import "server-only";
import { hoyChile } from "../crm/cadencia";
import type { Lead } from "../crm/tipos";
import { alcanceDesdePropuesta, elegirMonto, totalDesglose } from "../clientes/borrador";
import { esFecha, mensualidadesFaltantes } from "../clientes/mensualidades";
import { esPlanId, PLANES, precioEn, type PlanId } from "../hablahora/planes";
import {
  CONDICIONES_DEFECTO,
  hitosDesdeCondiciones,
  onboardingInicial,
  type AjustesContrato,
  type BorradorContrato,
  type Cliente,
  type FuenteContrato,
  type OpcionMonto,
  LIMITES_CONTRATO,
} from "../clientes/tipos";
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
  "contacto_nombre,email,telefono,direccion,fecha_inicio,alcance,monto_total,moneda,condiciones_pago,notas,plan_hablahora,cuota_mensual,inicio_cuota,onboarding,construccion_fecha";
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

/** Suscripción HablaHora sugerida para el contrato; `moneda` es la de la cuota (debe coincidir con la del contrato). */
interface CuotaSugerida {
  plan: PlanId;
  cuota: number;
  moneda: string;
  fuente: "diagnostico" | "propuesta";
}

interface DiagnosticoResumen {
  precio_calculado: number | null;
  moneda: string | null;
  condiciones_pago: string | null;
  respuestas_survey: {
    precio_detalle?: { cuota_mensual?: { plan?: unknown; cuota?: unknown } };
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

const ERROR_NO_GANADO = "Solo un lead en etapa «ganado» puede convertirse en cliente.";

/** Todo lo que se sabe de un lead ganado para armar el contrato (compartido por el borrador y la creación). */
interface ContextoContrato {
  lead: Lead;
  diag: DiagnosticoResumen | null;
  clienteId: string | null;
  monto: ReturnType<typeof elegirMonto>;
  alcance: { texto: string | null; fuente: "propuesta" | "diagnostico" | null };
  /** Sugerida solo si su moneda coincide con la del monto elegido (nunca se mezclan monedas). */
  cuota: CuotaSugerida | null;
}

const opcionMonto = (fuente: FuenteContrato, monto: unknown, moneda: string | null | undefined): OpcionMonto | null => {
  const n = monto == null ? NaN : Number(monto);
  return Number.isFinite(n) && n > 0 ? { fuente, monto: n, moneda: moneda?.trim().toUpperCase() || null } : null;
};

/** (a) cuota del diagnóstico; (b) plan de la propuesta con el precio del catálogo; (c) nada. */
function sugerirCuota(monedaMonto: string | null, diag: DiagnosticoResumen | null, propuesta: Lead["propuesta_ia"]): CuotaSugerida | null {
  const m = monedaMonto?.trim().toUpperCase();
  if (!m) return null;
  const cd = diag?.respuestas_survey?.precio_detalle?.cuota_mensual;
  const cuotaDiag = typeof cd?.cuota === "number" ? cd.cuota : NaN;
  if (cd && esPlanId(cd.plan) && Number.isFinite(cuotaDiag) && cuotaDiag >= 0 && diag?.moneda?.trim().toUpperCase() === m && precioEn(cd.plan, m)) {
    return { plan: cd.plan, cuota: Math.round(cuotaDiag * 100) / 100, moneda: m, fuente: "diagnostico" };
  }
  const plan = propuesta?.inversion_y_precios?.suscripcion_mensual?.plan;
  const monedaProp = propuesta?.inversion_y_precios?.moneda?.trim().toUpperCase();
  if (esPlanId(plan) && monedaProp === m) {
    const precio = precioEn(plan, m);
    if (precio) return { plan, cuota: precio.cuota, moneda: m, fuente: "propuesta" };
  }
  return null;
}

async function cargarContexto(leadId: string): Promise<{ ctx: ContextoContrato } | { error: string; status: number }> {
  const { data: lead, error } = await supabase().from(TABLA_LEADS).select("*").eq("id", leadId).maybeSingle<Lead>();
  if (error) return { error: errorClientes(error.message), status: 502 };
  if (!lead) return { error: "No existe ese lead", status: 404 };
  if (lead.etapa !== "ganado") return { error: ERROR_NO_GANADO, status: 409 };

  const { data: existente } = await supabase().from(TABLA_CLIENTES).select("id").eq("lead_id", leadId).maybeSingle<{ id: string }>();

  let diag: DiagnosticoResumen | null = null;
  if (lead.diagnostico_id) {
    const { data } = await supabase()
      .from("diagnosticos_clientes")
      .select("precio_calculado,moneda,condiciones_pago,respuestas_survey")
      .eq("id", lead.diagnostico_id)
      .maybeSingle<DiagnosticoResumen>();
    diag = data;
  }

  // La propuesta personalizada es lo que el cliente aceptó: tiene prioridad sobre el diagnóstico y el lead.
  const propuesta = lead.propuesta_ia;
  const monto = elegirMonto({
    propuesta: opcionMonto("propuesta", totalDesglose(propuesta?.inversion_y_precios?.desglose, propuesta?.inversion_y_precios?.descuento_pct), propuesta?.inversion_y_precios?.moneda),
    diagnostico: opcionMonto("diagnostico", diag?.precio_calculado, diag?.moneda),
    lead: opcionMonto("lead", lead.valor_estimado, lead.moneda),
  });
  const dePropuesta = alcanceDesdePropuesta(propuesta);
  const deDiagnostico = diag ? alcanceDesdeDiagnostico(diag) : null;
  const alcance = dePropuesta
    ? { texto: dePropuesta, fuente: "propuesta" as const }
    : { texto: deDiagnostico, fuente: deDiagnostico ? ("diagnostico" as const) : null };

  return { ctx: { lead, diag, clienteId: existente?.id ?? null, monto, alcance, cuota: sugerirCuota(monto.moneda, diag, propuesta) } };
}

/** Borrador que se muestra al consultor antes de convertir un lead ganado en cliente. */
export async function cargarBorrador(leadId: string): Promise<{ ok: true; borrador: BorradorContrato } | { ok: false; status: number; error: string }> {
  const r = await cargarContexto(leadId);
  if ("error" in r) return { ok: false, status: r.status, error: r.error };
  const { lead, diag, clienteId, monto, alcance, cuota } = r.ctx;
  const condiciones = diag?.condiciones_pago?.trim();
  return {
    ok: true,
    borrador: {
      lead_id: lead.id,
      nombre_negocio: lead.nombre_negocio,
      monto_total: monto.monto,
      moneda: monto.moneda,
      fuente_monto: monto.fuente,
      alternativas: monto.alternativas,
      condiciones_pago: condiciones || CONDICIONES_DEFECTO,
      fuente_condiciones: condiciones ? "diagnostico" : "predeterminada",
      alcance: alcance.texto,
      fuente_alcance: alcance.fuente,
      fecha_inicio: hoyChile(),
      ya_es_cliente: clienteId,
      plan_hablahora: cuota?.plan ?? null,
      cuota_mensual: cuota?.cuota ?? null,
      fuente_cuota: cuota?.fuente ?? null,
    },
  };
}

const ETIQUETA_FUENTE: Record<FuenteContrato, string> = { propuesta: "propuesta", diagnostico: "diagnóstico", lead: "lead" };

/**
 * Convierte un lead ganado en cliente: copia contacto y toma monto, moneda, condiciones y alcance
 * de la propuesta aceptada, el diagnóstico o el lead (en ese orden), salvo lo que el consultor haya
 * ajustado. Genera los hitos de cobro desde los valores finales y la lista de onboarding.
 */
export async function crearClienteDesdeLead(leadId: string, ajustes: AjustesContrato = {}): Promise<{ cliente?: Cliente; error?: string; status: number }> {
  const r = await cargarContexto(leadId);
  if ("error" in r) return { error: r.error, status: r.status };
  const { lead, diag, clienteId, monto: auto, alcance, cuota: sugerida } = r.ctx;
  if (clienteId) return { error: "Este lead ya es cliente.", status: 409 };

  const monto = ajustes.monto_total !== undefined ? ajustes.monto_total : auto.monto;
  const moneda = ajustes.moneda !== undefined ? ajustes.moneda : auto.moneda;
  const condiciones = ajustes.condiciones_pago ?? (diag?.condiciones_pago?.trim() || CONDICIONES_DEFECTO);
  const textoAlcance = ajustes.alcance !== undefined ? ajustes.alcance : alcance.texto;
  const inicio = ajustes.fecha_inicio ?? hoyChile();
  // Lo sugerido solo vale si el contrato final sigue en la moneda de la cuota (el consultor pudo cambiarla).
  const sug = sugerida && sugerida.moneda === moneda?.trim().toUpperCase() ? sugerida : null;
  const plan = ajustes.plan_hablahora !== undefined ? ajustes.plan_hablahora : (sug?.plan ?? null);
  const cuotaMensual = ajustes.cuota_mensual !== undefined ? ajustes.cuota_mensual : (sug?.cuota ?? null);
  const inicioCuota = ajustes.inicio_cuota ?? null;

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
      fecha_inicio: inicio,
      alcance: textoAlcance,
      monto_total: monto,
      moneda,
      condiciones_pago: condiciones,
      plan_hablahora: plan,
      cuota_mensual: cuotaMensual,
      inicio_cuota: inicioCuota,
      onboarding: onboardingInicial(plan),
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
      fecha_vencimiento: i === 0 ? inicio : null,
      estado: "pendiente",
    }));
    const { error: e3 } = await supabase().from(TABLA_PAGOS).insert(hitos);
    if (e3) return { error: errorClientes(e3.message), status: 502 };
  }

  const origen = !monto ? null : monto !== auto.monto ? "ajustado a mano" : auto.fuente ? ETIQUETA_FUENTE[auto.fuente] : null;
  let mensualidades = 0;
  if (cuotaMensual != null && inicioCuota) {
    const g = await generarMensualidades(cliente.id);
    mensualidades = g.creadas ?? 0;
    // El cliente ya existe: un fallo aquí no lo deshace (el consultor puede generarlas desde la ficha).
    if (g.error) console.error(`[clientes] mensualidades de ${cliente.id}: ${g.error}`);
  }

  const detalle = [
    origen ? `monto: ${origen}` : null,
    plan ? `plan HablaHora ${PLANES[plan].nombre}${cuotaMensual != null ? `, cuota mensual ${cuotaMensual}${moneda ? ` ${moneda}` : ""}` : ""}` : null,
  ].filter(Boolean);
  await registrarActividad(lead.id, "nota", `Convertido en cliente${detalle.length ? ` (${detalle.join("; ")})` : ""}`, {
    cliente_id: cliente.id,
    ...(mensualidades ? { mensualidades } : {}),
  });
  return { cliente: { ...cliente, plan_hablahora: plan, cuota_mensual: cuotaMensual, inicio_cuota: inicioCuota }, status: 201 };
}

const DIAS_ADELANTO_MENSUALIDADES = 30;

const sumarDias = (fecha: string, dias: number): string => {
  const [a, m, d] = fecha.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10);
};

/**
 * Crea las mensualidades de HablaHora que faltan (vencidas o por vencer en los próximos 30 días), una por periodo
 * YYYY-MM. Idempotente: respeta las existentes (incluidas las anuladas) y tolera una carrera con otra llamada.
 */
export async function generarMensualidades(clienteId: string): Promise<{ creadas?: number; error?: string; status: number }> {
  const { data: c, error } = await supabase()
    .from(TABLA_CLIENTES)
    .select("plan_hablahora,cuota_mensual,moneda,inicio_cuota")
    .eq("id", clienteId)
    .maybeSingle<Pick<Cliente, "plan_hablahora" | "cuota_mensual" | "moneda" | "inicio_cuota">>();
  if (error) return { error: errorClientes(error.message), status: 502 };
  if (!c) return { error: "No existe ese cliente", status: 404 };
  if (c.cuota_mensual == null || !c.inicio_cuota || !esFecha(c.inicio_cuota)) {
    return { error: "El cliente no tiene cuota mensual e inicio de cuota definidos.", status: 409 };
  }
  const nombrePlan = c.plan_hablahora && esPlanId(c.plan_hablahora) ? PLANES[c.plan_hablahora].nombre : null;
  const hasta = sumarDias(hoyChile(), DIAS_ADELANTO_MENSUALIDADES);
  const inicio = c.inicio_cuota;
  const cuota = Number(c.cuota_mensual);

  for (let intento = 0; intento < 2; intento++) {
    const { data: previos, error: e1 } = await supabase().from(TABLA_PAGOS).select("periodo").eq("cliente_id", clienteId).eq("tipo", "mensualidad");
    if (e1) return { error: errorClientes(e1.message), status: 502 };
    const faltan = mensualidadesFaltantes(inicio, hasta, (previos ?? []).map((p: { periodo: string | null }) => p.periodo).filter((p): p is string => !!p));
    if (!faltan.length) return { creadas: 0, status: 200 };
    const filas = faltan.map((f) => ({
      cliente_id: clienteId,
      concepto: `Mensualidad HablaHora${nombrePlan ? ` ${nombrePlan}` : ""} – ${f.periodo}`,
      tipo: "mensualidad",
      periodo: f.periodo,
      monto: cuota,
      moneda: c.moneda,
      fecha_vencimiento: f.vencimiento,
      estado: "pendiente",
    }));
    const { error: e2 } = await supabase().from(TABLA_PAGOS).insert(filas);
    if (!e2) return { creadas: filas.length, status: 200 };
    // Carrera: otra llamada creó algún periodo entre la lectura y el insert → se relee y se reintenta una vez.
    if (!/duplicate key/i.test(e2.message)) return { error: errorClientes(e2.message), status: 502 };
  }
  return { creadas: 0, status: 200 };
}

/** Normaliza un valor de formulario (texto, número, fecha) para guardarlo. Devuelve [valor] o un error. */
export function sanearCampo(campo: string, v: unknown, opciones: { estados?: readonly string[] } = {}): [unknown] | string {
  if (v === undefined) return "sin valor";
  if (campo === "estado") return opciones.estados?.includes(v as string) ? [v] : `estado inválido (usa ${opciones.estados?.join(", ")})`;
  if (campo === "plan_hablahora") {
    if (v === null || v === "") return [null];
    return esPlanId(v) ? [v] : "plan_hablahora inválido (usa esencial, profesional o avanzado)";
  }
  if (campo === "cuota_mensual") {
    if (v === null || v === "") return [null];
    const n = typeof v === "number" || typeof v === "string" ? Number(v) : NaN;
    return Number.isFinite(n) && n >= 0 && n <= LIMITES_CONTRATO.montoMax ? [Math.round(n * 100) / 100] : "cuota_mensual debe ser un número ≥ 0";
  }
  if (campo === "inicio_cuota") {
    if (v === null || v === "") return [null];
    return esFecha(v) ? [v] : "inicio_cuota debe ser una fecha válida YYYY-MM-DD";
  }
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
