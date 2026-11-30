// Borrador de contrato al convertir un lead ganado en cliente. Funciones puras (sin imports de
// servidor): las usa la API y se pueden probar sin base de datos.

import { esPlanId } from "../hablahora/planes";
import type { Propuesta } from "../tipos";
import { esFecha } from "./mensualidades";
import { LIMITES_CONTRATO, type AjustesContrato, type FuenteContrato, type OpcionMonto } from "./tipos";

const redondear2 = (n: number) => Math.round(n * 100) / 100;

/** Suma del desglose (montos netos) menos el descuento; null si no hay montos válidos. */
export function totalDesglose(desglose: { monto?: unknown }[] | null | undefined, descuentoPct?: unknown): number | null {
  const montos = (desglose ?? []).map((d) => d?.monto).filter((m): m is number => typeof m === "number" && Number.isFinite(m) && m > 0);
  if (!montos.length) return null;
  const suma = montos.reduce((a, b) => a + b, 0);
  // Un descuento fuera de 0–100 es un dato roto del agente: se ignora en vez de falsear la cifra.
  const dto = typeof descuentoPct === "number" && Number.isFinite(descuentoPct) && descuentoPct >= 0 && descuentoPct <= 100 ? descuentoPct : 0;
  return redondear2(suma * (1 - dto / 100));
}

/** Alcance contratado según lo que el cliente aceptó: un módulo por línea y la duración del piloto. */
export function alcanceDesdePropuesta(propuesta: Propuesta | null | undefined): string | null {
  const modulos = (propuesta?.solucion_propuesta?.entregables_clave ?? [])
    .map((e) => (typeof e?.modulo === "string" ? e.modulo.replace(/\s+/g, " ").trim().slice(0, 120) : ""))
    .filter(Boolean)
    .slice(0, 12)
    .map((m) => `- ${m}`);
  const duracion = propuesta?.estructura_piloto?.duracion;
  const piloto = typeof duracion === "string" && duracion.trim() ? `Piloto: ${duracion.replace(/\s+/g, " ").trim().slice(0, 120)}` : null;
  const texto = [...modulos, ...(piloto ? [piloto] : [])].join("\n");
  return texto ? texto.slice(0, LIMITES_CONTRATO.alcance) : null;
}

interface FuentesMonto {
  propuesta?: OpcionMonto | null;
  diagnostico?: OpcionMonto | null;
  lead?: OpcionMonto | null;
}

/** Elige el monto por prioridad propuesta > diagnóstico > lead y avisa de las fuentes que discrepan. */
export function elegirMonto(fuentes: FuentesMonto): {
  monto: number | null;
  moneda: string | null;
  fuente: FuenteContrato | null;
  alternativas: OpcionMonto[];
} {
  const presentes = ([fuentes.propuesta, fuentes.diagnostico, fuentes.lead] as (OpcionMonto | null | undefined)[]).filter(
    (o): o is OpcionMonto => !!o,
  );
  const elegida = presentes[0];
  if (!elegida) return { monto: null, moneda: null, fuente: null, alternativas: [] };
  const alternativas = presentes.slice(1).filter((o) => Math.abs(o.monto - elegida.monto) > 0.5 || o.moneda !== elegida.moneda);
  return { monto: elegida.monto, moneda: elegida.moneda, fuente: elegida.fuente, alternativas };
}

const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;

function fechaValida(s: string): boolean {
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return false;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.getUTCFullYear() === Number(m[1]) && d.getUTCMonth() === Number(m[2]) - 1 && d.getUTCDate() === Number(m[3]);
}

/**
 * Valida los ajustes del diálogo. Se hace en el servidor porque el diálogo no es de fiar: lo que
 * llega aquí acaba en la tabla de clientes y en los hitos de cobro. Los campos desconocidos se ignoran.
 */
export function sanearAjustes(cuerpo: unknown): { ok: true; ajustes: AjustesContrato } | { ok: false; error: string } {
  if (!cuerpo || typeof cuerpo !== "object" || Array.isArray(cuerpo)) return { ok: false, error: "El cuerpo debe ser un objeto JSON" };
  const c = cuerpo as Record<string, unknown>;
  const ajustes: AjustesContrato = {};

  if (c.monto_total !== undefined) {
    if (c.monto_total === null) ajustes.monto_total = null;
    else if (typeof c.monto_total !== "number" || !Number.isFinite(c.monto_total)) return { ok: false, error: "monto_total debe ser un número" };
    else if (c.monto_total <= 0 || c.monto_total > LIMITES_CONTRATO.montoMax) {
      return { ok: false, error: `monto_total debe ser mayor que 0 y no superar ${LIMITES_CONTRATO.montoMax}` };
    } else ajustes.monto_total = redondear2(c.monto_total);
  }

  if (c.moneda !== undefined) {
    if (c.moneda === null) ajustes.moneda = null;
    else {
      const m = typeof c.moneda === "string" ? c.moneda.trim().toUpperCase() : "";
      if (!/^[A-Z]{3}$/.test(m)) return { ok: false, error: "moneda debe ser un código ISO de 3 letras (p. ej. CLP)" };
      ajustes.moneda = m;
    }
  }

  for (const [campo, max] of [["condiciones_pago", LIMITES_CONTRATO.condiciones], ["alcance", LIMITES_CONTRATO.alcance]] as const) {
    const v = c[campo];
    if (v === undefined) continue;
    if (v === null) {
      ajustes[campo] = null;
      continue;
    }
    if (typeof v !== "string") return { ok: false, error: `${campo} debe ser texto` };
    const t = v.replace(/\r\n?/g, "\n").trim();
    if (CONTROL.test(t)) return { ok: false, error: `${campo} contiene caracteres no permitidos` };
    if (t.length > max) return { ok: false, error: `${campo} no puede superar ${max} caracteres` };
    ajustes[campo] = t || null;
  }

  if (c.fecha_inicio !== undefined) {
    if (c.fecha_inicio === null) ajustes.fecha_inicio = null;
    else if (typeof c.fecha_inicio !== "string" || !fechaValida(c.fecha_inicio)) return { ok: false, error: "fecha_inicio debe ser una fecha válida YYYY-MM-DD" };
    else ajustes.fecha_inicio = c.fecha_inicio;
  }

  if (c.plan_hablahora !== undefined) {
    if (c.plan_hablahora === null) ajustes.plan_hablahora = null;
    else if (!esPlanId(c.plan_hablahora)) return { ok: false, error: "plan_hablahora debe ser esencial, profesional, avanzado o null" };
    else ajustes.plan_hablahora = c.plan_hablahora;
  }

  if (c.cuota_mensual !== undefined) {
    if (c.cuota_mensual === null) ajustes.cuota_mensual = null;
    else if (typeof c.cuota_mensual !== "number" || !Number.isFinite(c.cuota_mensual)) return { ok: false, error: "cuota_mensual debe ser un número" };
    else if (c.cuota_mensual < 0 || c.cuota_mensual > LIMITES_CONTRATO.montoMax) {
      return { ok: false, error: `cuota_mensual debe estar entre 0 y ${LIMITES_CONTRATO.montoMax}` };
    } else ajustes.cuota_mensual = redondear2(c.cuota_mensual);
  }

  if (c.inicio_cuota !== undefined) {
    if (c.inicio_cuota === null) ajustes.inicio_cuota = null;
    else if (!esFecha(c.inicio_cuota)) return { ok: false, error: "inicio_cuota debe ser una fecha válida YYYY-MM-DD" };
    else ajustes.inicio_cuota = c.inicio_cuota;
  }

  return { ok: true, ajustes };
}
