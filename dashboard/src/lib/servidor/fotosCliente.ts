import "server-only";
import { sanearFotos, type FotoWeb } from "../crm/fotosWeb";
import { sanearEleccion, type MarcaWeb } from "../crm/marcaWeb";
import type { Lead } from "../crm/tipos";
import { TABLA_CLIENTES } from "./clientes";
import { TABLA_LEADS } from "./crm";
import { asegurarFotosLead, tiposDeLogos, type FotosWebGuardadas } from "./enriquecer";
import { supabase } from "./supabase";

// Fotos del negocio que el Agente 5.3 puede usar en la landing: viven en leads.datos_prospeccion.fotos_web del lead del cliente.
// El consultor puede excluir fotos, describir qué muestran y agregar otras por dirección; una relectura del sitio conserva sus cambios.

export interface FotosCliente {
  fecha: string | null;
  estado: FotosWebGuardadas["estado"] | "sin_leer";
  sitio_web: string | null;
  fotos: FotoWeb[];
  marca: MarcaWeb;
}

async function leadDe(clienteId: string): Promise<Pick<Lead, "id" | "sitio_web" | "datos_prospeccion"> | null> {
  const { data: c } = await supabase().from(TABLA_CLIENTES).select("lead_id").eq("id", clienteId).maybeSingle<{ lead_id: string }>();
  if (!c?.lead_id) return null;
  const { data } = await supabase().from(TABLA_LEADS).select("id,sitio_web,datos_prospeccion").eq("id", c.lead_id).maybeSingle<Pick<Lead, "id" | "sitio_web" | "datos_prospeccion">>();
  return data ?? null;
}

const resumen = (lead: Pick<Lead, "sitio_web" | "datos_prospeccion">): FotosCliente => {
  const f = (lead.datos_prospeccion as { fotos_web?: FotosWebGuardadas } | null)?.fotos_web;
  const marca = (lead.datos_prospeccion as { marca_web?: MarcaWeb } | null)?.marca_web;
  return { fecha: f?.fecha ?? null, estado: f?.estado ?? "sin_leer", sitio_web: lead.sitio_web ?? null, fotos: f?.fotos ?? [], marca: { ...marca, logos: marca?.logos ?? [], whatsapps_sitio: marca?.whatsapps_sitio ?? [] } };
};

export async function cargarFotosCliente(clienteId: string): Promise<FotosCliente | null> {
  const lead = await leadDe(clienteId);
  return lead ? resumen(lead) : null;
}

export async function guardarFotosCliente(clienteId: string, crudo: unknown, eleccion?: unknown): Promise<FotosCliente | null> {
  const lead = await leadDe(clienteId);
  if (!lead) return null;
  const fotos = sanearFotos(crudo);
  const previo = (lead.datos_prospeccion as { fotos_web?: FotosWebGuardadas } | null)?.fotos_web;
  const fotos_web: FotosWebGuardadas = { fecha: previo?.fecha ?? new Date().toISOString(), estado: fotos.length ? "ok" : "sin_fotos", fotos };
  let marca_web = (lead.datos_prospeccion as { marca_web?: MarcaWeb } | null)?.marca_web;
  if (eleccion !== undefined) marca_web = { logos: marca_web?.logos ?? [], whatsapps_sitio: marca_web?.whatsapps_sitio ?? [], ...sanearEleccion(eleccion) };
  // También se miran los logos elegidos o escritos a mano (el navegador no decide de qué tipo son).
  if (eleccion !== undefined && marca_web) Object.assign(marca_web, await tiposDeLogos([...marca_web.logos.map((l) => l.url), marca_web.logo_fondo_claro, marca_web.logo_fondo_oscuro]));
  const datos_prospeccion = { ...(lead.datos_prospeccion ?? {}), fotos_web, ...(marca_web ? { marca_web } : {}) };
  const { error } = await supabase().from(TABLA_LEADS).update({ datos_prospeccion }).eq("id", lead.id);
  if (error) throw new Error(error.message);
  return resumen({ sitio_web: lead.sitio_web, datos_prospeccion });
}

/** Vuelve a leer el sitio (conservando lo que editó el consultor). */
export async function releerFotosCliente(clienteId: string): Promise<FotosCliente | null> {
  const lead = await leadDe(clienteId);
  if (!lead) return null;
  await asegurarFotosLead(lead.id, true);
  return cargarFotosCliente(clienteId);
}
