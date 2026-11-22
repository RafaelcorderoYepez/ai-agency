import "server-only";
import { hoyISO } from "../crm/contacto";
import type { Lead } from "../crm/tipos";
import { hitosDesdeCondiciones, onboardingInicial, type Cliente } from "../clientes/tipos";
import { registrarActividad, TABLA_LEADS } from "./crm";
import { supabase } from "./supabase";

export const TABLA_CLIENTES = "clientes";
export const TABLA_PAGOS = "pagos";
/**
 * Columnas de un cliente para listas y fichas: todas menos "construccion" (la landing y el flujo del
 * Agente 5.3 pesan decenas de KB; se piden con GET /api/clientes/:id/construccion).
 */
const COLUMNAS_CLIENTE =
  "id,proyecto_id,lead_id,diagnostico_id,created_at,updated_at,estado,nombre_negocio,razon_social,identificador_fiscal," +
  "contacto_nombre,email,telefono,direccion,fecha_inicio,alcance,monto_total,moneda,condiciones_pago,notas,onboarding,construccion_fecha";
export const SELECT_CLIENTE = `${COLUMNAS_CLIENTE}, pagos(*)`;
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Errores de Supabase traducidos a una instrucción accionable. */
export function errorClientes(mensaje: string): string {
  if (/construccion/i.test(mensaje) && /does not exist|schema cache/i.test(mensaje)) {
    return `${mensaje}. Falta aplicar supabase/migraciones/2026-11-22_construccion_cliente.sql en el SQL Editor de Supabase.`;
  }
  if (/does not exist|could not find the table|schema cache/i.test(mensaje)) {
    return `${mensaje}. Falta aplicar supabase/migraciones/2026-11-22_clientes_pagos.sql en el SQL Editor de Supabase.`;
  }
  if (/permission denied/i.test(mensaje)) {
    return `${mensaje}. Ejecuta: GRANT SELECT, INSERT, UPDATE, DELETE ON public.clientes, public.pagos TO service_role;`;
  }
  return mensaje;
}

interface DiagnosticoResumen {
  precio_calculado: number | null;
  moneda: string | null;
  condiciones_pago: string | null;
  respuestas_survey: {
    negocio?: { razon_social?: string; direccion?: string };
    solicita_web?: boolean;
    solicita_automatizacion?: boolean;
    especialidades?: string[];
    funcionalidades?: { addons_web?: string[]; modulos_ia?: string[]; pasarelas_pago?: string[] };
    procesos_operativos?: string[];
  };
}

/** Texto del alcance contratado a partir de lo que el cliente pidió en el survey. */
function alcanceDesdeDiagnostico(d: DiagnosticoResumen): string | null {
  const r = d.respuestas_survey ?? {};
  const partes: string[] = [];
  if (r.solicita_web) {
    const extras = [...(r.funcionalidades?.addons_web ?? []), ...(r.funcionalidades?.modulos_ia ?? [])];
    partes.push(`Sitio web${extras.length ? `: ${extras.join(", ")}` : ""}`);
    if (r.funcionalidades?.pasarelas_pago?.length) partes.push(`Pagos: ${r.funcionalidades.pasarelas_pago.join(", ")}`);
  }
  if (r.solicita_automatizacion) partes.push(`Automatización${r.procesos_operativos?.length ? `: ${r.procesos_operativos.join(", ")}` : ""}`);
  return partes.length ? partes.join("\n") : null;
}

/**
 * Convierte un lead ganado en cliente: copia contacto y, si tiene diagnóstico, monto, moneda,
 * condiciones y alcance. Genera los hitos de cobro desde las condiciones y la lista de onboarding.
 */
export async function crearClienteDesdeLead(leadId: string): Promise<{ cliente?: Cliente; error?: string; status: number }> {
  const { data: lead, error } = await supabase().from(TABLA_LEADS).select("*").eq("id", leadId).maybeSingle<Lead>();
  if (error) return { error: errorClientes(error.message), status: 502 };
  if (!lead) return { error: "No existe ese lead", status: 404 };
  if (lead.etapa !== "ganado") return { error: "Solo un lead en etapa «ganado» puede convertirse en cliente.", status: 409 };

  const { data: existente } = await supabase().from(TABLA_CLIENTES).select("id").eq("lead_id", leadId).maybeSingle();
  if (existente) return { error: "Este lead ya es cliente.", status: 409 };

  let diag: DiagnosticoResumen | null = null;
  if (lead.diagnostico_id) {
    const { data } = await supabase()
      .from("diagnosticos_clientes")
      .select("precio_calculado,moneda,condiciones_pago,respuestas_survey")
      .eq("id", lead.diagnostico_id)
      .maybeSingle<DiagnosticoResumen>();
    diag = data;
  }

  const monto = diag?.precio_calculado != null ? Number(diag.precio_calculado) : lead.valor_estimado != null ? Number(lead.valor_estimado) : null;
  const moneda = diag?.moneda ?? lead.moneda ?? null;
  const condiciones = diag?.condiciones_pago ?? null;
  const hoy = hoyISO();

  const { data: cliente, error: e2 } = await supabase()
    .from(TABLA_CLIENTES)
    .insert({
      proyecto_id: lead.proyecto_id,
      lead_id: lead.id,
      diagnostico_id: lead.diagnostico_id,
      estado: "onboarding",
      nombre_negocio: lead.nombre_negocio,
      razon_social: diag?.respuestas_survey?.negocio?.razon_social || null,
      contacto_nombre: lead.contacto_nombre,
      email: lead.email,
      telefono: lead.telefono,
      direccion: diag?.respuestas_survey?.negocio?.direccion || lead.direccion,
      fecha_inicio: hoy,
      alcance: diag ? alcanceDesdeDiagnostico(diag) : null,
      monto_total: monto,
      moneda,
      condiciones_pago: condiciones,
      onboarding: onboardingInicial(),
    })
    .select("*")
    .single<Cliente>();
  if (e2) return { error: errorClientes(e2.message), status: /duplicate key/i.test(e2.message) ? 409 : 502 };

  if (monto) {
    const hitos = hitosDesdeCondiciones(condiciones, monto).map((h, i) => ({
      cliente_id: cliente.id,
      concepto: h.concepto,
      monto: h.monto,
      moneda,
      fecha_vencimiento: i === 0 ? hoy : null,
      estado: "pendiente",
    }));
    const { error: e3 } = await supabase().from(TABLA_PAGOS).insert(hitos);
    if (e3) return { error: errorClientes(e3.message), status: 502 };
  }
  await registrarActividad(lead.id, "nota", "Convertido en cliente", { cliente_id: cliente.id });
  return { cliente, status: 201 };
}

/** Normaliza un valor de formulario (texto, número, fecha) para guardarlo. Devuelve [valor] o un error. */
export function sanearCampo(campo: string, v: unknown, opciones: { estados?: readonly string[] } = {}): [unknown] | string {
  if (v === undefined) return "sin valor";
  if (campo === "estado") return opciones.estados?.includes(v as string) ? [v] : `estado inválido (usa ${opciones.estados?.join(", ")})`;
  if (/^fecha/.test(campo)) {
    if (v === null || v === "") return [null];
    return typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? [v] : `${campo} debe ser YYYY-MM-DD`;
  }
  if (campo === "monto" || campo === "monto_total") {
    if ((v === null || v === "") && campo === "monto_total") return [null];
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 ? [Math.round(n * 100) / 100] : `${campo} debe ser un número ≥ 0`;
  }
  if (campo === "moneda") {
    if (v === null || v === "") return [null];
    return typeof v === "string" && /^[A-Za-z]{3}$/.test(v.trim()) ? [v.trim().toUpperCase()] : "moneda debe ser un código ISO de 3 letras";
  }
  if (campo === "onboarding") {
    if (!Array.isArray(v)) return "onboarding debe ser una lista";
    const tareas = v.slice(0, 60).flatMap((x) => {
      const t = x && typeof x === "object" ? (x as Record<string, unknown>) : {};
      if (typeof t.id !== "string" || !t.id) return [];
      const fecha = typeof t.fecha === "string" && /^\d{4}-\d{2}-\d{2}$/.test(t.fecha) ? t.fecha : null;
      const texto = typeof t.texto === "string" ? t.texto.trim().slice(0, 200) : undefined;
      return [{ id: t.id.slice(0, 40), hecho: t.hecho === true, fecha, ...(texto ? { texto } : {}) }];
    });
    return [tareas];
  }
  if (v === null) return campo === "nombre_negocio" || campo === "concepto" ? `${campo} es obligatorio` : [null];
  if (typeof v !== "string") return `${campo} debe ser texto`;
  const max = campo === "alcance" || campo === "notas" ? 4000 : 300;
  const t = v.trim().slice(0, max);
  if ((campo === "nombre_negocio" || campo === "concepto") && !t) return `${campo} es obligatorio`;
  return [t || null];
}
