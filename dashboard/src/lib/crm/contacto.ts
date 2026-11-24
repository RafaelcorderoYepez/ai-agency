// Normalización de contactos: clave anti-duplicados, móvil probable y enlaces de WhatsApp.

export const digitos = (t: string | null | undefined) => (t ?? "").replace(/\D/g, "");

const dominio = (url: string) =>
  url.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").split(/[/?#]/)[0];

const normalizarTexto = (t: string) =>
  t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/**
 * Nombre comercial limpio: en Google Maps muchos negocios añaden palabras clave separadas por "|"
 * ("Centro Odontológico Las Condes|Dentista en Las Condes|Ortodoncia…"). Se queda con la primera parte.
 */
export function limpiarNombre(nombre: string): string {
  const primero = nombre.split(/\s*[|｜]\s*/)[0]?.trim();
  return primero || nombre.trim();
}

/** Clave única del lead dentro de su proyecto: teléfono > dominio web > nombre. */
/** ¿Dos nombres de negocio son el mismo? Compara el nombre comercial limpio y normalizado
 *  (sin tildes, mayúsculas ni signos). Nombres de menos de 4 caracteres nunca coinciden. */
export function mismoNegocio(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b) return false;
  const x = normalizarTexto(limpiarNombre(a));
  return x.length >= 4 && x === normalizarTexto(limpiarNombre(b));
}

export function claveDedupe(l: { telefono?: string | null; sitio_web?: string | null; nombre_negocio: string }): string {
  const tel = digitos(l.telefono);
  if (tel.length >= 7) return `tel:${tel}`;
  if (l.sitio_web?.trim()) return `web:${dominio(l.sitio_web)}`;
  return `nombre:${normalizarTexto(l.nombre_negocio)}`;
}

/**
 * ¿El teléfono es un móvil (y por tanto WhatsApp probable)? Solo para países con numeración
 * móvil distinguible; en el resto devuelve null (no se sabe). Espera formato internacional.
 */
export function esMovil(telefono: string | null | undefined): boolean | null {
  const d = digitos(telefono);
  if (!d) return null;
  if (d.startsWith("56")) return d.length === 11 ? d[2] === "9" : null; // Chile: +56 9 XXXX XXXX
  if (d.startsWith("51")) return d.length === 11 ? d[2] === "9" : d.length >= 9 ? false : null; // Perú: +51 9XX XXX XXX
  if (d.startsWith("57")) return d.length === 12 ? d[2] === "3" : d.length >= 10 ? false : null; // Colombia: +57 3XX
  if (d.startsWith("54")) return d.startsWith("549") ? true : d.length >= 12 ? false : null; // Argentina: +54 9
  if (d.startsWith("34")) return d.length === 11 ? d[2] === "6" || d[2] === "7" : null; // España: 6/7
  return null;
}

/** wa.me necesita solo dígitos con código de país. null si el número es demasiado corto. */
export function enlaceWhatsApp(telefono: string | null | undefined, mensaje?: string | null): string | null {
  const d = digitos(telefono);
  if (d.length < 8) return null;
  return `https://wa.me/${d}${mensaje?.trim() ? `?text=${encodeURIComponent(mensaje.trim())}` : ""}`;
}

/** Fecha local YYYY-MM-DD (para comparar con proxima_accion_fecha sin desfases de zona horaria). */
export function hoyISO(d = new Date()): string {
  const z = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}

export function sumarDiasISO(dias: number, desde = new Date()): string {
  const d = new Date(desde);
  d.setDate(d.getDate() + dias);
  return hoyISO(d);
}
