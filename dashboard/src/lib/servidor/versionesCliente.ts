import "server-only";
import { revisarAjuste } from "../clientes/ajuste";
import { esLogoBlanco, type MarcaWeb } from "../crm/marcaWeb";
import type { FotoWeb } from "../crm/fotosWeb";
import { TABLA_CLIENTES } from "./clientes";
import { TABLA_LEADS } from "./crm";
import { ejecutarMotor } from "./motor";
import { supabase } from "./supabase";

// Historial de entregables del cliente y ajustes a la landing conservando su diseño.
// Las copias las hace un trigger de la base (migración 2026-12-13); aquí solo se leen, se restauran y se ajusta.

export const MAX_CAMBIOS = 1500;
const TABLA = "construcciones_historial";
const FALTA = "Falta aplicar supabase/migraciones/2026-12-13_historial_construcciones.sql en el SQL Editor de Supabase.";

export class ErrorVersion extends Error {
  constructor(
    mensaje: string,
    readonly estado: number,
  ) {
    super(mensaje);
  }
}
const errorBase = (m: string) => new ErrorVersion(/does not exist|could not find|schema cache/i.test(m) ? `${m}. ${FALTA}` : m, 502);

export interface VersionCliente {
  id: string;
  created_at: string;
  construccion_fecha: string | null;
  origen: string | null;
}

export async function listarVersiones(clienteId: string): Promise<VersionCliente[]> {
  const { data, error } = await supabase()
    .from(TABLA)
    .select("id,created_at,construccion_fecha,origen:construccion->meta->>origen")
    .eq("cliente_id", clienteId)
    .order("created_at", { ascending: false })
    .limit(10);
  if (error) throw errorBase(error.message);
  return (data ?? []) as unknown as VersionCliente[];
}

type Construccion = Record<string, unknown> & { landing_html?: string | null; meta?: Record<string, unknown>; control_calidad?: Record<string, unknown> & { avisos?: string[] } };

async function actual(clienteId: string) {
  const { data, error } = await supabase()
    .from(TABLA_CLIENTES)
    .select("lead_id,nombre_negocio,telefono,direccion,construccion")
    .eq("id", clienteId)
    .maybeSingle<{ lead_id: string | null; nombre_negocio: string; telefono: string | null; direccion: string | null; construccion: Construccion | null }>();
  if (error) throw errorBase(error.message);
  if (!data) throw new ErrorVersion("No existe ese cliente", 404);
  return data;
}

async function escribir(clienteId: string, construccion: Construccion) {
  const { error } = await supabase().from(TABLA_CLIENTES).update({ construccion, construccion_fecha: new Date().toISOString() }).eq("id", clienteId);
  if (error) throw errorBase(error.message);
}

export async function restaurarVersion(clienteId: string, versionId: string): Promise<void> {
  const { data, error } = await supabase().from(TABLA).select("construccion").eq("id", versionId).eq("cliente_id", clienteId).maybeSingle<{ construccion: Construccion }>();
  if (error) throw errorBase(error.message);
  if (!data) throw new ErrorVersion("Esa versión no existe", 404);
  await escribir(clienteId, { ...data.construccion, meta: { ...data.construccion.meta, origen: "restaurada" } });
}

const enCurso = new Set<string>();

/** Aplica los cambios pedidos sobre la landing actual sin rediseñarla. No toca el flujo de n8n. */
export async function ajustarLanding(clienteId: string, cambios: string): Promise<{ avisos: string[] }> {
  if (enCurso.has(clienteId)) throw new ErrorVersion("Ya hay un ajuste en curso para este cliente.", 409);
  enCurso.add(clienteId);
  try {
    // Sin historial no se sobrescribe nada: se comprueba antes de gastar en el modelo.
    await listarVersiones(clienteId);
    const c = await actual(clienteId);
    const anterior = c.construccion?.landing_html;
    if (!anterior) throw new ErrorVersion("Este cliente no tiene landing que ajustar.", 409);

    const { data: lead } = c.lead_id
      ? await supabase().from(TABLA_LEADS).select("sitio_web,datos_prospeccion").eq("id", c.lead_id).maybeSingle<{ sitio_web: string | null; datos_prospeccion: { marca_web?: MarcaWeb; fotos_web?: { fotos?: FotoWeb[] } } | null }>()
      : { data: null };
    const marca = lead?.datos_prospeccion?.marca_web;
    const fotos = (lead?.datos_prospeccion?.fotos_web?.fotos ?? []).filter((f) => f.usar !== false).slice(0, 16).map((f) => ({ url: f.url, alt: f.descripcion || f.alt }));
    const logos = [marca?.logo_fondo_claro, marca?.logo_fondo_oscuro].filter((u): u is string => !!u);

    const blancos = logos.filter((u) => esLogoBlanco(u, marca?.blancos));
    const logo = logos.length
      ? { fondo_claro: marca?.logo_fondo_claro ?? null, fondo_oscuro: marca?.logo_fondo_oscuro ?? null, blancos, cabecera: marca?.cabecera_oscura ? "oscura" : "clara" }
      : null;

    const r = await ejecutarMotor({
      prompt: "05_4_ajustar_landing",
      max_tokens: 32_000,
      max_mensaje: 120_000,
      mensaje: JSON.stringify({
        cambios_pedidos: cambios,
        negocio: { nombre: c.nombre_negocio, telefono: c.telefono, direccion: c.direccion, sitio_web: lead?.sitio_web ?? null },
        imagenes_disponibles: [...logos.map((url) => ({ url, alt: "logo" })), ...fotos],
        logo,
        landing_actual: anterior,
      }),
    });
    const revision = revisarAjuste(anterior, r.output, { whatsapp: marca?.whatsapp, imagenesPermitidas: [...logos, ...fotos.map((f) => f.url)], logosBlancos: marca?.cabecera_oscura ? [] : blancos });
    if (!revision.ok) throw new ErrorVersion(`${revision.avisos[0]} No se guardó nada; prueba a pedir el cambio de otra forma.`, 502);

    // Se relee: si la construcción cambió mientras el modelo trabajaba, no se pisa.
    const ahora = await actual(clienteId);
    if (ahora.construccion?.landing_html !== anterior) throw new ErrorVersion("La landing cambió mientras se ajustaba. No se guardó nada.", 409);
    await escribir(clienteId, {
      ...ahora.construccion,
      landing_html: revision.html,
      control_calidad: { ...ahora.construccion.control_calidad, html_caracteres: revision.html.length },
      meta: { ...ahora.construccion.meta, origen: `ajuste: ${cambios.slice(0, 80)}` },
    });
    return { avisos: revision.avisos };
  } finally {
    enCurso.delete(clienteId);
  }
}
