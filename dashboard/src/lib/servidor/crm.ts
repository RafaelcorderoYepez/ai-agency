import "server-only";
import { debeAplicarse, fechaCadencia, hoyChile, pasoSegunContactos, TIPOS_CADENCIA } from "../crm/cadencia";
import { claveDedupe, esMovil, limpiarNombre, mismoNegocio } from "../crm/contacto";
import { TIPOS_CONTACTO, type Etapa, type Lead, type TipoActividad } from "../crm/tipos";
import type { CanalEntrada } from "../diagnostico/tipos";
import type { Leads, Research } from "../tipos";
import { supabase, TABLA } from "./supabase";

export const TABLA_LEADS = "leads";
export const TABLA_ACTIVIDADES = "actividades";

/** Errores de Supabase traducidos a una instrucción accionable (migración pendiente o permisos). */
export function errorCrm(mensaje: string): string {
  if (/mensaje_ia/i.test(mensaje)) {
    return `${mensaje}. Falta aplicar supabase/migraciones/2026-11-29_mensaje_ia.sql en el SQL Editor de Supabase.`;
  }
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
 * Fija la próxima acción de un lead "contactado" según cuántos contactos lleva (cadencia de
 * seguimiento). No registra actividad: solo actualiza proxima_accion y su fecha.
 */
export async function aplicarCadencia(lead: Lead, tipo: TipoActividad): Promise<Lead> {
  if (!(TIPOS_CADENCIA as readonly string[]).includes(tipo) || lead.etapa !== "contactado") return lead;
  const { count, error: errCount } = await supabase()
    .from(TABLA_ACTIVIDADES)
    .select("id", { count: "exact", head: true })
    .eq("lead_id", lead.id)
    .in("tipo", [...TIPOS_CADENCIA]);
  if (errCount) throw new Error(errorCrm(errCount.message));
  const hoy = hoyChile();
  const paso = pasoSegunContactos(count ?? 0);
  if (!paso || !debeAplicarse(lead, hoy)) return lead;
  const { data, error } = await supabase()
    .from(TABLA_LEADS)
    .update({ proxima_accion: paso.accion, proxima_accion_fecha: fechaCadencia(hoy, paso.dias) })
    .eq("id", lead.id)
    .select("*")
    .single();
  if (error) throw new Error(errorCrm(error.message));
  return data as Lead;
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
    // La clave se calcula con el nombre original de Maps (como siempre), para no duplicar al reimportar.
    const clave = claveDedupe({ telefono: l.telefono, sitio_web: l.sitio_web, nombre_negocio: nombre });
    const limpio = limpiarNombre(nombre);
    if (filas.has(clave)) continue;
    filas.set(clave, {
      proyecto_id: proyectoId,
      origen: "prospeccion",
      etapa: "nuevo",
      clave_dedupe: clave,
      nombre_negocio: limpio,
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
        // Nombre tal como aparece en Google Maps (con sus palabras clave), si se limpió.
        ...(limpio !== nombre ? { nombre_maps: nombre } : {}),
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

// ── Fase 2: diagnóstico (survey) ↔ lead ─────────────────────────────────────

/** Fila mínima de diagnosticos_clientes que necesita la vinculación. */
export interface DiagnosticoParaLead {
  id: string;
  proyecto_id: number;
  datos_cliente: { nombre?: string; email?: string; telefono?: string };
  respuestas_survey: { negocio?: { nombre_negocio?: string; direccion?: string } };
  precio_calculado: number | null;
  moneda: string | null;
  /** Estado en el Panel de Consultor (los diagnósticos anteriores al CRM pueden estar ya avanzados). */
  estado?: string;
}

/** Mismo número aunque uno venga con código de país y el otro no: se comparan los últimos 8 dígitos. */
const mismoTelefono = (a: string | null | undefined, b: string | null | undefined) => {
  const x = (a ?? "").replace(/\D/g, "");
  const y = (b ?? "").replace(/\D/g, "");
  return x.length >= 8 && y.length >= 8 && x.slice(-8) === y.slice(-8);
};

/**
 * Asocia un diagnóstico a su lead del mismo proyecto: primero por el id que trae el enlace del
 * survey (?lead=), luego por teléfono y por email. Si no hay ninguno, crea un lead entrante.
 * El lead pasa a "respondio" si aún estaba en "nuevo" o "contactado".
 */
export async function vincularDiagnostico(d: DiagnosticoParaLead, leadIdEnlace?: string | null): Promise<Lead> {
  return (await vincularConCanal(d, leadIdEnlace)).lead;
}

/** Igual que `vincularDiagnostico`, y además dice cómo se encontró el lead (ver `CanalEntrada`). */
export async function vincularConCanal(d: DiagnosticoParaLead, leadIdEnlace?: string | null): Promise<{ lead: Lead; canal: CanalEntrada }> {
  const { data: candidatos, error } = await supabase().from(TABLA_LEADS).select("*").eq("proyecto_id", d.proyecto_id);
  if (error) throw new Error(errorCrm(error.message));
  const leads = (candidatos ?? []) as Lead[];
  const email = d.datos_cliente.email?.trim().toLowerCase() || null;
  const orden = ["nuevo", "contactado", "respondio", "reunion", "propuesta_enviada", "ganado", "perdido"];
  const rango = (e: Etapa) => (e === "perdido" ? -1 : orden.indexOf(e));
  // Último recurso: mismo nombre de negocio en el proyecto (el contacto pudo dejar otro teléfono o email
  // que los del lead). Entre varios, el más avanzado en el embudo (p. ej. el ganado, que ya es cliente).
  const porNombre = leads
    .filter((l) => mismoNegocio(l.nombre_negocio, d.respuestas_survey.negocio?.nombre_negocio))
    .sort((a, b) => rango(b.etapa) - rango(a.etapa))[0];
  const porEnlace = leadIdEnlace ? leads.find((l) => l.id === leadIdEnlace) : undefined;
  const lead =
    porEnlace ||
    leads.find((l) => mismoTelefono(l.telefono, d.datos_cliente.telefono)) ||
    (email ? leads.find((l) => l.email?.toLowerCase() === email) : undefined) ||
    porNombre;
  const canal: CanalEntrada = porEnlace ? "enlace_crm" : lead ? "anonimo_reconocido" : "anonimo_nuevo";

  const datosDiag = { diagnostico_id: d.id, precio: d.precio_calculado, moneda: d.moneda, canal };
  // Etapa a la que debe llegar el lead: la del panel si ya avanzó (propuesta/ganado/perdido); si no, "respondio".
  const etapaDiag: Etapa = esEspejo(d.estado) ? d.estado : "respondio";

  if (lead) {
    const cambios: Record<string, unknown> = { diagnostico_id: d.id };
    if (!lead.email && email) cambios.email = email;
    if (!lead.contacto_nombre && d.datos_cliente.nombre) cambios.contacto_nombre = d.datos_cliente.nombre;
    if (lead.valor_estimado == null && d.precio_calculado != null) cambios.valor_estimado = d.precio_calculado;
    if (!lead.moneda && d.moneda) cambios.moneda = d.moneda;
    const { data, error: e2 } = await supabase().from(TABLA_LEADS).update(cambios).eq("id", lead.id).select("*").single();
    if (e2) throw new Error(errorCrm(e2.message));
    await registrarActividad(lead.id, "diagnostico", null, datosDiag);
    // Solo avanza: un lead que ya va más adelante (p. ej. en reunión) no retrocede a "respondio".
    const final = orden.indexOf(etapaDiag) > orden.indexOf(lead.etapa) ? await cambiarEtapa(data as Lead, etapaDiag) : (data as Lead);
    return { lead: final, canal };
  }

  const nombre = d.respuestas_survey.negocio?.nombre_negocio?.trim() || d.datos_cliente.nombre?.trim() || "—";
  const telefono = d.datos_cliente.telefono?.trim() || null;
  const { data: nuevo, error: e3 } = await supabase()
    .from(TABLA_LEADS)
    .insert({
      proyecto_id: d.proyecto_id,
      origen: "diagnostico",
      etapa: etapaDiag,
      clave_dedupe: claveDedupe({ telefono, nombre_negocio: nombre }),
      nombre_negocio: nombre,
      contacto_nombre: d.datos_cliente.nombre || null,
      telefono,
      whatsapp_probable: esMovil(telefono),
      email,
      direccion: d.respuestas_survey.negocio?.direccion || null,
      valor_estimado: d.precio_calculado,
      moneda: d.moneda,
      diagnostico_id: d.id,
    })
    .select("*")
    .single();
  if (e3) throw new Error(errorCrm(e3.message));
  await registrarActividad(nuevo.id, "diagnostico", null, datosDiag);
  return { lead: nuevo as Lead, canal };
}

/** Vincula los diagnósticos del proyecto que aún no tienen lead (para los recibidos antes del CRM). */
export async function sincronizarDiagnosticos(proyectoId: number): Promise<number> {
  const [{ data: diags, error: e1 }, { data: vinculados, error: e2 }] = await Promise.all([
    supabase().from("diagnosticos_clientes").select("id,proyecto_id,datos_cliente,respuestas_survey,precio_calculado,moneda,estado").eq("proyecto_id", proyectoId),
    supabase().from(TABLA_LEADS).select("diagnostico_id").eq("proyecto_id", proyectoId).not("diagnostico_id", "is", null),
  ]);
  if (e1) throw new Error(errorCrm(e1.message));
  if (e2) throw new Error(errorCrm(e2.message));
  const ya = new Set((vinculados ?? []).map((v) => v.diagnostico_id));
  const pendientes = ((diags ?? []) as DiagnosticoParaLead[]).filter((d) => !ya.has(d.id));
  for (const d of pendientes) await vincularDiagnostico(d);
  return pendientes.length;
}

/** Estados que significan lo mismo en el diagnóstico (Panel de Consultor) y en el lead (CRM). */
export const ESTADOS_ESPEJO = ["propuesta_enviada", "ganado", "perdido"] as const;
type EstadoEspejo = (typeof ESTADOS_ESPEJO)[number];
export const esEspejo = (v: unknown): v is EstadoEspejo => ESTADOS_ESPEJO.includes(v as EstadoEspejo);

/** Panel de Consultor → CRM: el lead vinculado al diagnóstico pasa a la misma etapa. */
export async function reflejarEnLead(diagnosticoId: string, estado: EstadoEspejo) {
  const { data: lead, error } = await supabase().from(TABLA_LEADS).select("id,etapa").eq("diagnostico_id", diagnosticoId).maybeSingle<Pick<Lead, "id" | "etapa">>();
  if (error) throw new Error(errorCrm(error.message));
  if (lead && lead.etapa !== estado) await cambiarEtapa(lead, estado);
}

/** CRM → Panel de Consultor: el diagnóstico vinculado al lead pasa al mismo estado. */
export async function reflejarEnDiagnostico(diagnosticoId: string, etapa: EstadoEspejo) {
  const { error } = await supabase().from("diagnosticos_clientes").update({ estado: etapa }).eq("id", diagnosticoId);
  if (error) throw new Error(errorCrm(error.message));
}
