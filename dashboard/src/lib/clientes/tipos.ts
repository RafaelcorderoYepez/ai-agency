// Nivel cliente (fase 3.1): tablas public.clientes y public.pagos. Las listas deben coincidir con
// los CHECK de supabase/esquema.sql.
import { canalesOfrecidos, esPlanId, type PlanId } from "../hablahora/planes";

export const ESTADOS_CLIENTE = ["onboarding", "construccion", "piloto", "activo", "pausado", "terminado"] as const;
export type EstadoCliente = (typeof ESTADOS_CLIENTE)[number];

export const ESTADOS_PAGO = ["pendiente", "pagado", "anulado"] as const;
export type EstadoPago = (typeof ESTADOS_PAGO)[number];

/** hito = pago único de la implementación (suma el monto del contrato); mensualidad = cuota recurrente de HablaHora. */
export const TIPOS_PAGO = ["hito", "mensualidad"] as const;
export type TipoPago = (typeof TIPOS_PAGO)[number];

/** Tareas estándar del onboarding (sus textos se traducen en la interfaz). */
export const TAREAS_ONBOARDING = ["contrato", "primer_pago", "accesos", "logo", "textos", "fotos", "dominio", "whatsapp"] as const;
export type TareaEstandar = (typeof TAREAS_ONBOARDING)[number];

/** Tareas de onboarding del asistente HablaHora (se añaden cuando el cliente tiene plan; HablaHora se configura en su consola). */
export const TAREAS_HABLAHORA = ["hablahora_cuenta", "hablahora_servicios", "hablahora_conocimiento", "hablahora_whatsapp", "hablahora_pruebas", "hablahora_cuota"] as const;
export type TareaHablahora = (typeof TAREAS_HABLAHORA)[number];

/** Ids de las tareas HablaHora que aplican al plan (sin WhatsApp si el plan no lo incluye); [] si no hay plan válido. */
export function tareasHablahora(plan: string | null | undefined): TareaHablahora[] {
  if (!esPlanId(plan)) return [];
  const conWhatsapp = canalesOfrecidos(plan).includes("whatsapp");
  return TAREAS_HABLAHORA.filter((id) => id !== "hablahora_whatsapp" || conWhatsapp);
}

export interface TareaOnboarding {
  /** Id estándar (TareaEstandar) o "extra-…" para las añadidas a mano. */
  id: string;
  hecho: boolean;
  /** Fecha en que se marcó (YYYY-MM-DD). */
  fecha?: string | null;
  /** Solo en las tareas añadidas a mano. */
  texto?: string;
}

export interface Cliente {
  id: string;
  proyecto_id: number;
  lead_id: string | null;
  diagnostico_id: string | null;
  created_at: string;
  updated_at: string;
  estado: EstadoCliente;
  nombre_negocio: string;
  razon_social: string | null;
  identificador_fiscal: string | null;
  contacto_nombre: string | null;
  email: string | null;
  telefono: string | null;
  direccion: string | null;
  fecha_inicio: string | null;
  alcance: string | null;
  monto_total: number | null;
  moneda: string | null;
  condiciones_pago: string | null;
  notas: string | null;
  /** Suscripción HablaHora (opcional): plan del catálogo y cuota mensual NETA en la moneda del contrato. */
  plan_hablahora?: PlanId | null;
  cuota_mensual?: number | null;
  /** Vence la primera mensualidad ese día (YYYY-MM-DD); vacío = el asistente aún no está en marcha, no se cobra. */
  inicio_cuota?: string | null;
  onboarding: TareaOnboarding[];
  /** Fecha de los entregables del Agente 5.3 (la construcción en sí se pide aparte: es grande). */
  construccion_fecha?: string | null;
}

/** Entregables del Agente 5.3 (columna clientes.construccion), sin el HTML de la landing. */
export interface ConstruccionCliente {
  resumen_construccion?: {
    activos_generados?: string[];
    instrucciones_despliegue?: string;
    modulos_implementados?: { modulo?: string; disparador?: string; que_hace?: string }[];
    configuracion_pendiente?: string[];
  };
  n8n_workflow_json?: { name?: string; nodes?: unknown[] } & Record<string, unknown>;
  control_calidad?: { avisos?: string[]; html_caracteres?: number; nodos_flujo?: number };
  meta?: { incluir_landing?: boolean; idioma?: string; fuente_propuesta?: "personalizada" | "base"; web_leida?: boolean; con_diagnostico?: boolean; estado_anterior?: string };
}

/** Estados en los que se pueden generar los entregables (igual que el flujo del Agente 5.3). */
export const ESTADOS_CONSTRUCCION: readonly EstadoCliente[] = ["onboarding", "construccion"];

/** ¿El alcance contratado incluye sitio web? Sin alcance escrito, se asume que sí (valor por defecto de la casilla). */
export const alcanceIncluyeWeb = (alcance: string | null | undefined) =>
  !alcance?.trim() || /\b(web|sitio|landing|p[aá]gina|website)\b/i.test(alcance);

export interface Pago {
  id: string;
  cliente_id: string;
  created_at: string;
  updated_at: string;
  concepto: string;
  monto: number;
  moneda: string | null;
  fecha_vencimiento: string | null;
  estado: EstadoPago;
  fecha_pago: string | null;
  metodo: string | null;
  referencia: string | null;
  notas: string | null;
  tipo?: TipoPago;
  /** YYYY-MM de una mensualidad (único por cliente); null en los hitos. */
  periodo?: string | null;
}

export type ClienteConPagos = Cliente & { pagos: Pago[] };

export const CAMPOS_CLIENTE = [
  "estado",
  "nombre_negocio",
  "razon_social",
  "identificador_fiscal",
  "contacto_nombre",
  "email",
  "telefono",
  "direccion",
  "fecha_inicio",
  "alcance",
  "monto_total",
  "moneda",
  "condiciones_pago",
  "notas",
  "plan_hablahora",
  "cuota_mensual",
  "inicio_cuota",
  "onboarding",
] as const;

export const CAMPOS_PAGO = ["concepto", "monto", "moneda", "fecha_vencimiento", "estado", "fecha_pago", "metodo", "referencia", "notas"] as const;

export const onboardingInicial = (plan?: string | null): TareaOnboarding[] =>
  [...TAREAS_ONBOARDING, ...tareasHablahora(plan)].map((id) => ({ id, hecho: false }));

/** Resumen de cobro de la IMPLEMENTACIÓN (hitos): los anulados y las mensualidades no cuentan. */
export function resumenPagos(pagos: Pick<Pago, "monto" | "estado" | "tipo">[]) {
  const validos = pagos.filter((p) => p.estado !== "anulado" && p.tipo !== "mensualidad");
  const total = validos.reduce((s, p) => s + Number(p.monto), 0);
  const pagado = validos.filter((p) => p.estado === "pagado").reduce((s, p) => s + Number(p.monto), 0);
  return { total, pagado, pendiente: total - pagado, pct: total ? Math.round((pagado / total) * 100) : 0 };
}

/**
 * Hitos de cobro a partir de las condiciones de pago, p. ej. "50% al iniciar, 50% contra entrega"
 * → [{ 50%, "Al iniciar" }, { 50%, "Contra entrega" }]. Si los porcentajes no suman 100, un único hito.
 */
export function hitosDesdeCondiciones(condiciones: string | null | undefined, total: number): { concepto: string; monto: number }[] {
  const tramos = (condiciones ?? "")
    .split(/[,;\n]|\s+y\s+|\s+and\s+|\.\s/i)
    .map((t) => t.trim().replace(/\.$/, ""))
    .map((t) => ({ t, m: t.match(/(\d{1,3}(?:[.,]\d+)?)\s*%/) }))
    .filter((x) => x.m);
  const pcts = tramos.map((x) => Number(x.m![1].replace(",", ".")));
  const suma = pcts.reduce((a, b) => a + b, 0);
  if (!tramos.length || Math.abs(suma - 100) > 0.5 || !total) return [{ concepto: "100%", monto: total }];

  let acumulado = 0;
  return tramos.map((x, i) => {
    const monto = i === tramos.length - 1 ? Math.round((total - acumulado) * 100) / 100 : Math.round(total * pcts[i]) / 100;
    acumulado += monto;
    const resto = x.t.replace(x.m![0], "").trim();
    const concepto = `${pcts[i]}%${resto ? ` ${resto}` : ""}`;
    return { concepto, monto };
  });
}

// ── Conversión de un lead ganado en cliente: borrador de contrato ────────────────────────────────
// El diálogo de confirmación muestra este borrador (con el origen de cada dato) y el consultor puede
// ajustarlo antes de crear el cliente. Los montos son NETOS (el impuesto va aparte, como en las propuestas).

/** Opciones de condiciones de pago del diálogo; la primera es la predeterminada. */
export const CONDICIONES_PREDEFINIDAS = [
  "30% al iniciar, 40% en el piloto, 30% al final",
  "50% al iniciar, 50% contra entrega",
  "100% al iniciar",
] as const;
export const CONDICIONES_DEFECTO = CONDICIONES_PREDEFINIDAS[0];

export type FuenteContrato = "propuesta" | "diagnostico" | "lead";

export interface OpcionMonto {
  fuente: FuenteContrato;
  monto: number;
  moneda: string | null;
}

export interface BorradorContrato {
  lead_id: string;
  nombre_negocio: string;
  /** Monto neto propuesto y su origen (null si ninguna fuente lo tiene). */
  monto_total: number | null;
  moneda: string | null;
  fuente_monto: FuenteContrato | null;
  /** Otras fuentes con una cifra o moneda distinta de la elegida, para que el consultor decida. */
  alternativas: OpcionMonto[];
  /** Las del diagnóstico si las hay; si no, CONDICIONES_DEFECTO. */
  condiciones_pago: string;
  fuente_condiciones: "diagnostico" | "predeterminada";
  alcance: string | null;
  fuente_alcance: "propuesta" | "diagnostico" | null;
  /** YYYY-MM-DD (hoy en America/Santiago). */
  fecha_inicio: string;
  /** Id del cliente si el lead ya lo es (la interfaz no debe crear otro). */
  ya_es_cliente: string | null;
  /** Suscripción HablaHora sugerida: la cuota del diagnóstico (editada por el consultor) o, si no, plan de la propuesta con montos del catálogo. Solo si su moneda coincide con la del monto. */
  plan_hablahora: PlanId | null;
  cuota_mensual: number | null;
  fuente_cuota: "diagnostico" | "propuesta" | null;
}

/** Ajustes que el consultor hace en el diálogo; lo que no venga se calcula como hasta ahora. */
export interface AjustesContrato {
  monto_total?: number | null;
  moneda?: string | null;
  condiciones_pago?: string | null;
  alcance?: string | null;
  fecha_inicio?: string | null;
  plan_hablahora?: PlanId | null;
  cuota_mensual?: number | null;
  inicio_cuota?: string | null;
}

export const LIMITES_CONTRATO = { alcance: 2000, condiciones: 500, montoMax: 10_000_000_000 } as const;

/** CSV de pagos para llevarlos a una herramienta contable. Con BOM para que Excel lea bien las tildes. */
export function pagosCsv(
  filas: (Pago & { cliente: string; proyecto: string; identificador_fiscal: string | null })[],
  separador: "," | ";" = ",",
): string {
  const columnas = [
    "cliente", "identificador_fiscal", "proyecto", "concepto", "tipo", "monto", "moneda", "estado",
    "fecha_vencimiento", "fecha_pago", "metodo", "referencia", "notas", "id_pago",
  ];
  const celda = (v: unknown) => {
    const t = v == null ? "" : String(v);
    return /["\n\r]|[,;]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  const lineas = filas.map((p) =>
    [p.cliente, p.identificador_fiscal, p.proyecto, p.concepto, p.tipo ?? "hito", Number(p.monto).toFixed(2), p.moneda, p.estado,
      p.fecha_vencimiento, p.fecha_pago, p.metodo, p.referencia, p.notas, p.id].map(celda).join(separador),
  );
  return "﻿" + [columnas.join(separador), ...lineas].join("\r\n") + "\r\n";
}
