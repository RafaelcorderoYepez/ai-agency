import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Cliente de Supabase SOLO para el servidor (Route Handlers). Usa la service_role key,
// que nunca debe llegar al navegador: por eso las variables NO llevan el prefijo NEXT_PUBLIC_.

export const TABLA = process.env.SUPABASE_TABLE_PROYECTOS || "Proyectos";
export const TABLA_DIAGNOSTICOS = "diagnosticos_clientes";

let cliente: SupabaseClient | null = null;

export function supabase(): SupabaseClient {
  if (cliente) return cliente;
  const url = process.env.SUPABASE_URL;
  const clave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !clave) {
    throw new Error("Faltan SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en dashboard/.env.local");
  }
  cliente = createClient(url, clave, { auth: { persistSession: false, autoRefreshToken: false } });
  return cliente;
}

export const COLUMNAS_RESUMEN = "id,created_at,nicho_objetivo,estado";
export const COLUMNAS_COMPLETAS =
  "id,created_at,nicho_objetivo,estado,output_research,output_copy,output_leads,output_propuesta,output_construccion,config_diagnostico";
