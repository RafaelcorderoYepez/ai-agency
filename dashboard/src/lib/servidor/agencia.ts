import "server-only";
import { AGENCIA_VACIA, CAMPOS_AGENCIA, type Agencia } from "../propuestas/comun";
import { supabase } from "./supabase";

/** Datos de la agencia; si la tabla aún no existe (migración pendiente), devuelve los campos vacíos. */
/** Columnas añadidas por migraciones posteriores: si faltan, la app sigue funcionando sin ellas. */
const OPCIONALES = { color_acento: "2026-11-23_agencia_color_acento.sql", logo_oscuro: "2026-11-23_agencia_logo_oscuro.sql" } as const;
const RE_OPCIONALES = new RegExp(Object.keys(OPCIONALES).join("|"));

/** Aviso con las migraciones de columnas opcionales que faltan según el mensaje de error de PostgREST. */
export function avisoMigracion(mensaje: string): string | null {
  const faltan = Object.entries(OPCIONALES).filter(([c]) => mensaje.includes(c)).map(([, m]) => `supabase/migraciones/${m}`);
  return faltan.length ? `Falta aplicar ${faltan.join(" y ")} en el SQL Editor de Supabase.` : null;
}
export const esColumnaOpcional = (mensaje: string) => RE_OPCIONALES.test(mensaje);
export const sinOpcionales = <T extends object>(o: T) =>
  Object.fromEntries(Object.entries(o).filter(([k]) => !(k in OPCIONALES))) as Partial<T>;

/** Datos de la agencia; si la tabla aún no existe (migración pendiente), devuelve los campos vacíos. */
export async function cargarAgencia(): Promise<{ agencia: Agencia; error?: string }> {
  let { data, error } = await supabase().from("agencia").select(CAMPOS_AGENCIA.join(",")).eq("id", 1).maybeSingle<Agencia>();
  if (error && esColumnaOpcional(error.message)) {
    const aviso = avisoMigracion(error.message) ?? undefined;
    ({ data, error } = await supabase().from("agencia").select(CAMPOS_AGENCIA.filter((c) => !(c in OPCIONALES)).join(",")).eq("id", 1).maybeSingle<Agencia>());
    if (!error) return { agencia: { ...AGENCIA_VACIA, ...(data ?? {}) }, error: aviso };
  }
  if (error) {
    const falta = /does not exist|could not find the table|schema cache/i.test(error.message);
    return { agencia: AGENCIA_VACIA, error: falta ? "Falta aplicar supabase/migraciones/2026-11-22_agencia_branding.sql en el SQL Editor de Supabase." : error.message };
  }
  return { agencia: { ...AGENCIA_VACIA, ...(data ?? {}) } };
}

const LOGO = /^data:image\/(png|jpeg|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/;
const MAX_LOGO = 420_000; // ~300 KB de imagen en base64

/** Valida y normaliza los campos enviados desde la pantalla de Configuración. */
export function sanearAgencia(b: Record<string, unknown>): { cambios: Partial<Agencia> } | { error: string } {
  const cambios: Record<string, unknown> = {};
  for (const campo of CAMPOS_AGENCIA) {
    if (!(campo in b)) continue;
    const v = b[campo];
    if (campo === "validez_dias") {
      const n = Number(v);
      if (!Number.isInteger(n) || n < 1 || n > 365) return { error: "La validez debe ser un número de días entre 1 y 365." };
      cambios[campo] = n;
      continue;
    }
    if (v === null || v === "") {
      cambios[campo] = null;
      continue;
    }
    if (typeof v !== "string") return { error: `${campo} debe ser texto` };
    if (campo === "logo" || campo === "logo_oscuro") {
      if (!LOGO.test(v)) return { error: "El logo debe ser una imagen PNG, JPG, WebP o SVG." };
      if (v.length > MAX_LOGO) return { error: "El logo es demasiado grande (máximo ~300 KB). Usa una versión más ligera." };
      cambios[campo] = v;
      continue;
    }
    if (campo === "color_marca" || campo === "color_acento") {
      if (!/^#[0-9a-fA-F]{6}$/.test(v)) return { error: "El color debe tener el formato #rrggbb." };
      cambios[campo] = v.toLowerCase();
      continue;
    }
    cambios[campo] = v.trim().slice(0, campo === "nota_confidencialidad" ? 500 : 200) || null;
  }
  return { cambios: cambios as Partial<Agencia> };
}
