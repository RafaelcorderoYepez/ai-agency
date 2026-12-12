import "server-only";
import { normalizarConfig } from "../diagnostico/config";
import type { RespuestaConfig } from "../diagnostico/tipos";
import { limpiarNombre } from "../crm/contacto";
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

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Datos mínimos del lead para personalizar el enlace del diagnóstico (`?lead=<uuid>`): solo el nombre del
 * negocio y el primer nombre del contacto, lo que el propio consultor ya escribe en su mensaje. Nunca
 * teléfono, correo ni dirección. Devuelve null (sin error) si el id no es válido, no es de este proyecto,
 * o el lead ya está ganado/perdido: el enlace sigue funcionando, solo que sin personalizar.
 */
export async function cargarInvitado(proyectoId: number, leadId: string | null): Promise<{ negocio: string; nombre: string | null } | null> {
  if (!leadId || !UUID.test(leadId)) return null;
  const { data, error } = await supabase()
    .from("leads")
    .select("nombre_negocio,contacto_nombre,etapa")
    .eq("id", leadId)
    .eq("proyecto_id", proyectoId)
    .maybeSingle<{ nombre_negocio: string | null; contacto_nombre: string | null; etapa: string }>();
  if (error || !data || data.etapa === "ganado" || data.etapa === "perdido") return null;
  const negocio = limpiarNombre(data.nombre_negocio ?? "").slice(0, 120);
  if (!negocio) return null;
  const nombre = data.contacto_nombre?.trim().split(/\s+/)[0]?.slice(0, 40) || null;
  return { negocio, nombre };
}
