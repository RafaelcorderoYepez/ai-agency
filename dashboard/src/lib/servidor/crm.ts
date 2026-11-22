import "server-only";
import { claveDedupe, esMovil } from "../crm/contacto";
import { TIPOS_CONTACTO, type Etapa, type Lead, type TipoActividad } from "../crm/tipos";
import type { Leads, Research } from "../tipos";
import { supabase, TABLA } from "./supabase";

export const TABLA_LEADS = "leads";
export const TABLA_ACTIVIDADES = "actividades";

/** Errores de Supabase traducidos a una instrucción accionable (migración pendiente o permisos). */
export function errorCrm(mensaje: string): string {
  if (/does not exist|could not find the table|schema cache/i.test(mensaje)) {
    return `${mensaje}. Falta aplicar supabase/migraciones/2026-11-22_crm_leads_actividades.sql en el SQL Editor de Supabase.`;
  }
  if (/permission denied/i.test(mensaje)) {
    return `${mensaje}. Ejecuta: GRANT SELECT, INSERT, UPDATE, DELETE ON public.leads, public.actividades TO service_role;`;
  }
  return mensaje;
}

export async function registrarActividad(leadId: string, tipo: TipoActividad, descripcion: string | null, datos: Record<string, unknown> = {}) {
  const { data, error } = await supabase()
    .from(TABLA_ACTIVIDADES)
    .insert({ lead_id: leadId, tipo, descripcion, datos })
    .select("*")
    .single();
  if (error) throw new Error(errorCrm(error.message));
  return data;
}

/** Cambia la etapa y deja constancia en el historial. Devuelve el lead actualizado. */
export async function cambiarEtapa(lead: Pick<Lead, "id" | "etapa">, hasta: Etapa, extra: Record<string, unknown> = {}) {
  const { data, error } = await supabase()
    .from(TABLA_LEADS)
    .update({ etapa: hasta, ...extra })
    .eq("id", lead.id)
    .select("*")
    .single();
  if (error) throw new Error(errorCrm(error.message));
  if (lead.etapa !== hasta) await registrarActividad(lead.id, "cambio_etapa", null, { desde: lead.etapa, hasta });
  return data as Lead;
}

/** Un contacto real (WhatsApp, llamada, email, reunión) saca al lead de "nuevo". */
export async function avanzarSiContacto(lead: Lead, tipo: TipoActividad): Promise<Lead> {
  return lead.etapa === "nuevo" && TIPOS_CONTACTO.includes(tipo) ? cambiarEtapa(lead, "contactado") : lead;
}

/**
 * Copia output_leads.leads_calificados del proyecto a la tabla leads. Idempotente: la clave
 * (proyecto_id, clave_dedupe) evita duplicados, así que se puede repetir tras cada ejecución del Agente 3.
 */
export async function importarLeads(proyectoId: number): Promise<{ nuevos: number; existentes: number; total: number }> {
  const { data: proyecto, error } = await supabase()
    .from(TABLA)
    .select("id,output_leads,output_research,config_diagnostico")
    .eq("id", proyectoId)
    .maybeSingle<{ id: number; output_leads: Leads | null; output_research: Research | null; config_diagnostico: { branding?: { moneda?: string } } | null }>();
  if (error) throw new Error(error.message);
  if (!proyecto) throw new Error(`No existe el proyecto ${proyectoId}`);

  const calificados = proyecto.output_leads?.leads_calificados ?? [];
  if (!calificados.length) return { nuevos: 0, existentes: 0, total: 0 };

  const moneda =
    proyecto.output_research?.cliente_ideal?.moneda?.codigo_iso?.toUpperCase().match(/^[A-Z]{3}$/)?.[0] ??
    proyecto.config_diagnostico?.branding?.moneda?.toUpperCase().match(/^[A-Z]{3}$/)?.[0] ??
    null;

  // Un mismo negocio puede repetirse en la salida del agente: se deduplica antes de insertar.
  const filas = new Map<string, Record<string, unknown>>();
  for (const l of calificados) {
    const nombre = l.nombre_negocio?.trim();
    if (!nombre) continue;
    const clave = claveDedupe({ telefono: l.telefono, sitio_web: l.sitio_web, nombre_negocio: nombre });
    if (filas.has(clave)) continue;
    filas.set(clave, {
      proyecto_id: proyectoId,
      origen: "prospeccion",
      etapa: "nuevo",
      clave_dedupe: clave,
      nombre_negocio: nombre,
      telefono: l.telefono || null,
      whatsapp_probable: esMovil(l.telefono),
      email: l.email || null,
      sitio_web: l.sitio_web || null,
      direccion: l.direccion_zona || null,
      score: typeof l.score_calificacion === "number" ? Math.round(l.score_calificacion) : null,
      gancho: l.gancho_personalizado || null,
      datos_prospeccion: {
        rating_google: l.rating_google ?? null,
        total_resenas: l.total_resenas ?? null,
        motivo_calificacion: l.motivo_calificacion ?? null,
        fuente: l.fuente ?? proyecto.output_leads?.parametros_busqueda?.fuente ?? null,
      },
      moneda,
    });
  }

  // ON CONFLICT DO NOTHING: solo vuelven las filas realmente insertadas.
  const { data: insertados, error: errIns } = await supabase()
    .from(TABLA_LEADS)
    .upsert([...filas.values()], { onConflict: "proyecto_id,clave_dedupe", ignoreDuplicates: true })
    .select("id");
  if (errIns) throw new Error(errorCrm(errIns.message));

  const nuevos = insertados?.length ?? 0;
  if (nuevos) {
    const { error: errAct } = await supabase()
      .from(TABLA_ACTIVIDADES)
      .insert(insertados!.map((l) => ({ lead_id: l.id, tipo: "importacion", descripcion: null, datos: { fuente: "agente_3" } })));
    if (errAct) throw new Error(errorCrm(errAct.message));
  }
  return { nuevos, existentes: filas.size - nuevos, total: filas.size };
}
