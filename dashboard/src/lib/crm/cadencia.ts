// Cadencia de seguimiento de leads "contactado" sin respuesta. Funciones puras (sin imports de
// servidor) para usarlas igual en la API y en la interfaz.

/** Tipos de actividad que cuentan como un intento de contacto. */
export const TIPOS_CADENCIA = ["whatsapp", "llamada", "email"] as const;

export interface PasoCadencia {
  accion: string;
  dias: number;
}

export const ACCION_CIERRE = "Cierre: sin respuesta";

const ACCIONES_AUTOMATICAS = new Set(
  [
    "Seguimiento 1",
    "Seguimiento 2 (último intento)",
    ACCION_CIERRE,
    // Textos que fijaba antes la interfaz; se tratan como automáticos para poder reemplazarlos.
    "Seguimiento si no responde",
    "Follow up if no reply",
  ].map((t) => t.toLowerCase()),
);

/** Próximo paso según los contactos ya hechos; null si no hay cadencia (0 o más de 3). */
export function pasoSegunContactos(n: number): PasoCadencia | null {
  if (n === 1) return { accion: "Seguimiento 1", dias: 3 };
  if (n === 2) return { accion: "Seguimiento 2 (último intento)", dias: 4 };
  if (n === 3) return { accion: ACCION_CIERRE, dias: 7 };
  return null;
}

/** True si la acción la puso la propia cadencia (o la interfaz antigua), no el consultor. */
export function esAccionAutomatica(texto: string | null): boolean {
  return texto !== null && ACCIONES_AUTOMATICAS.has(texto.trim().toLowerCase());
}

/** Fecha de hoy (YYYY-MM-DD) en Chile, independiente de la zona del proceso. */
export function hoyChile(ahora: Date = new Date()): string {
  // El locale en-CA formatea como YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Santiago", year: "numeric", month: "2-digit", day: "2-digit" }).format(ahora);
}

/** Suma días naturales a `hoy` (YYYY-MM-DD) operando en UTC; sábado y domingo pasan al lunes. */
export function fechaCadencia(hoy: string, dias: number): string {
  const [a, m, d] = hoy.split("-").map(Number);
  const f = new Date(Date.UTC(a, m - 1, d + dias));
  const dow = f.getUTCDay();
  if (dow === 6) f.setUTCDate(f.getUTCDate() + 2);
  else if (dow === 0) f.setUTCDate(f.getUTCDate() + 1);
  return f.toISOString().slice(0, 10);
}

/** Se respeta una fecha futura puesta a mano; una puesta por la cadencia se actualiza. */
export function debeAplicarse(
  lead: { etapa: string; proxima_accion: string | null; proxima_accion_fecha: string | null },
  hoy: string,
): boolean {
  if (lead.etapa !== "contactado") return false;
  return !lead.proxima_accion_fecha || lead.proxima_accion_fecha <= hoy || esAccionAutomatica(lead.proxima_accion);
}
