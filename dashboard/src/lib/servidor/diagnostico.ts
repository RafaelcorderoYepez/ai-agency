import "server-only";
import { normalizarConfig } from "../diagnostico/config";
import type { RespuestaConfig } from "../diagnostico/tipos";
import { supabase, TABLA } from "./supabase";

export function idValido(v: string): number | null {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
}

/** Lee SOLO nicho y config_diagnostico (nunca los outputs internos) para la app pública. */
export async function cargarConfig(proyectoId: number): Promise<RespuestaConfig | null> {
  const { data, error } = await supabase()
    .from(TABLA)
    .select("id,nicho_objetivo,config_diagnostico")
    .eq("id", proyectoId)
    .maybeSingle<{ id: number; nicho_objetivo: string | null; config_diagnostico: unknown }>();
  if (error) throw new Error(error.message);
  if (!data) return null;
  return { proyecto_id: data.id, nicho_objetivo: data.nicho_objetivo, ...normalizarConfig(data.config_diagnostico) };
}

/** Traduce el error de permisos de Postgres a una instrucción accionable. */
export function mensajeSupabase(mensaje: string): string {
  return /permission denied/i.test(mensaje)
    ? `${mensaje}. Ejecuta en el SQL Editor de Supabase: GRANT SELECT, INSERT, UPDATE ON public.diagnosticos_clientes TO service_role;`
    : mensaje;
}
