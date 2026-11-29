// Contrato de los borradores de mensaje del CRM (funciones puras: se usan en el servidor y en la interfaz).
import { TIPOS_MENSAJE, type BorradorMensaje, type TipoMensaje } from "./tipos";

export const MAX_MENSAJE = 600;
export const MAX_NOTA = 300;

/** Mensaje que toca según cuántos contactos de WhatsApp ya se registraron en el lead. */
export function tipoSugerido(contactosWhatsApp: number): TipoMensaje {
  return contactosWhatsApp <= 0 ? "primer_contacto" : contactosWhatsApp === 1 ? "seguimiento_1" : "seguimiento_2";
}

export const esTipoMensaje = (v: unknown): v is TipoMensaje => typeof v === "string" && (TIPOS_MENSAJE as readonly string[]).includes(v);

// Enlaces: el modelo no debe inventarlos (el consultor decide qué enlace mandar, p. ej. el del diagnóstico).
const ENLACE = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|cl|net|org|io|ai|pe|co|ar|es)\b)/i;
// Caracteres de control (salvo salto de línea y tabulación).
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;

function limpio(v: unknown, max: number, permitirVacio: boolean): string | null | undefined {
  if (v == null || v === "") return permitirVacio ? null : undefined;
  if (typeof v !== "string") return undefined;
  const t = v.replace(/\r\n/g, "\n").trim();
  if (!t) return permitirVacio ? null : undefined;
  if (t.length > max || CONTROL.test(t)) return undefined;
  return t;
}

/**
 * Valida lo que devolvió el modelo antes de guardarlo y mostrarlo: tipos, largos, sin enlaces ni
 * caracteres de control. Devuelve el borrador normalizado o el motivo del rechazo.
 */
export function validarBorrador(crudo: unknown, tipo: TipoMensaje): { ok: true; borrador: BorradorMensaje } | { ok: false; error: string } {
  if (!crudo || typeof crudo !== "object" || Array.isArray(crudo)) return { ok: false, error: "La respuesta no es un objeto JSON." };
  const o = crudo as Record<string, unknown>;
  const mensaje = limpio(o.mensaje, MAX_MENSAJE, false);
  if (!mensaje) return { ok: false, error: `Falta "mensaje" o supera ${MAX_MENSAJE} caracteres.` };
  const alternativa = limpio(o.alternativa, MAX_MENSAJE, true);
  if (alternativa === undefined) return { ok: false, error: `"alternativa" no es válida (texto de hasta ${MAX_MENSAJE} caracteres).` };
  const nota = limpio(o.nota, MAX_NOTA, true);
  if (nota === undefined) return { ok: false, error: `"nota" no es válida (texto de hasta ${MAX_NOTA} caracteres).` };
  if (ENLACE.test(mensaje) || (alternativa && ENLACE.test(alternativa))) return { ok: false, error: "El mensaje contiene un enlace o dominio: no se permiten." };
  return { ok: true, borrador: { tipo, mensaje, alternativa, nota } };
}
