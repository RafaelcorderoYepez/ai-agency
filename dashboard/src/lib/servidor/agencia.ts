import "server-only";
import { AGENCIA_VACIA, CAMPOS_AGENCIA, type Agencia } from "../propuestas/comun";
import { supabase } from "./supabase";

/** Datos de la agencia; si la tabla aún no existe (migración pendiente), devuelve los campos vacíos. */
export async function cargarAgencia(): Promise<{ agencia: Agencia; error?: string }> {
  let { data, error } = await supabase().from("agencia").select(CAMPOS_AGENCIA.join(",")).eq("id", 1).maybeSingle<Agencia>();
  if (error && /color_acento/.test(error.message)) {
    // Migración 2026-11-23 pendiente: se sigue funcionando sin el acento.
    ({ data, error } = await supabase().from("agencia").select(CAMPOS_AGENCIA.filter((c) => c !== "color_acento").join(",")).eq("id", 1).maybeSingle<Agencia>());
    if (!error) return { agencia: { ...AGENCIA_VACIA, ...(data ?? {}) }, error: ERROR_ACENTO };
  }
  if (error) {
    const falta = /does not exist|could not find the table|schema cache/i.test(error.message);
    return { agencia: AGENCIA_VACIA, error: falta ? "Falta aplicar supabase/migraciones/2026-11-22_agencia_branding.sql en el SQL Editor de Supabase." : error.message };
  }
  return { agencia: { ...AGENCIA_VACIA, ...(data ?? {}) } };
}

export const ERROR_ACENTO = "Falta aplicar supabase/migraciones/2026-11-23_agencia_color_acento.sql en el SQL Editor de Supabase (color de acento).";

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
    if (campo === "logo") {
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
