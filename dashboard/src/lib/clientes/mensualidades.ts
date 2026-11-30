// Cuota mensual de HablaHora (cobro recurrente). Funciones puras: fechas en formato YYYY-MM-DD sin zona horaria.

/** Tope de mensualidades que se generan de una vez (evita bucles si las fechas están mal). */
export const MAX_MENSUALIDADES = 36;

const FECHA = /^(\d{4})-(\d{2})-(\d{2})$/;

export const esFecha = (v: unknown): v is string => {
  if (typeof v !== "string") return false;
  const m = FECHA.exec(v);
  if (!m) return false;
  const [a, mes, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const f = new Date(Date.UTC(a, mes - 1, d));
  return f.getUTCFullYear() === a && f.getUTCMonth() === mes - 1 && f.getUTCDate() === d;
};

/** Suma `k` meses conservando el día de `fecha`; si el mes destino es más corto, usa su último día (31 ene → 28 feb). */
export function sumarMeses(fecha: string, k: number): string {
  const m = FECHA.exec(fecha);
  if (!m) throw new Error(`Fecha inválida: ${fecha}`);
  const [a, mes, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const total = a * 12 + (mes - 1) + k;
  const anio = Math.floor(total / 12);
  const mesDestino = total - anio * 12;
  const ultimo = new Date(Date.UTC(anio, mesDestino + 1, 0)).getUTCDate();
  const dia = Math.min(d, ultimo);
  return `${String(anio).padStart(4, "0")}-${String(mesDestino + 1).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}

/** "2026-12-15" → "2026-12". */
export const periodoDe = (fecha: string): string => fecha.slice(0, 7);

export interface MensualidadPendiente {
  /** YYYY-MM del vencimiento: clave de idempotencia (un pago por cliente y periodo). */
  periodo: string;
  vencimiento: string;
}

/**
 * Mensualidades que faltan por crear: la primera vence en `inicio` y cada una al mes siguiente (mismo día),
 * hasta la fecha `hasta` inclusive. Se omiten los periodos que ya existen (`existentes`, formato YYYY-MM,
 * incluidos los anulados: una mensualidad anulada a propósito no se vuelve a crear).
 */
export function mensualidadesFaltantes(inicio: string, hasta: string, existentes: readonly string[]): MensualidadPendiente[] {
  if (!esFecha(inicio) || !esFecha(hasta)) return [];
  const ya = new Set(existentes);
  const salida: MensualidadPendiente[] = [];
  for (let k = 0; k < MAX_MENSUALIDADES; k++) {
    const vencimiento = sumarMeses(inicio, k);
    if (vencimiento > hasta) break;
    const periodo = periodoDe(vencimiento);
    if (!ya.has(periodo)) salida.push({ periodo, vencimiento });
  }
  return salida;
}
