// Controles deterministas sobre una landing ajustada por IA conservando el diseño (puro, sin red).
// La landing anterior es la referencia: el ajuste no puede introducir imágenes, scripts ni testimonios que no estuvieran.

export interface AjusteRevisado {
  ok: boolean;
  html: string;
  /** Motivo del rechazo (ok = false) o advertencias. */
  avisos: string[];
}

const texto = (s: string) => s.replace(/<[^>]*>/g, " ").replace(/&[a-z#0-9]+;/gi, " ").replace(/[“”«»"'…]/g, "").replace(/\s+/g, " ").trim().toLowerCase();
const todos = (html: string, re: RegExp): string[] => [...html.matchAll(re)].map((m) => m[1]);
const scripts = (html: string) => todos(html, /<script\b[^>]*?\bsrc\s*=\s*["']([^"']+)["']/gi);
const imagenes = (html: string) => todos(html, /<img\b[^>]*?\bsrc\s*=\s*["']([^"']+)["']/gi).filter((s) => !s.startsWith("data:"));
const citas = (html: string) => todos(html, /<blockquote\b[^>]*data-testimonio[^>]*>([\s\S]*?)<\/blockquote>/gi).map(texto);
const WHATSAPP = /(wa\.me\/|api\.whatsapp\.com\/send\/?\?phone=)\+?(\d{6,15})/gi;

export function revisarAjuste(anterior: string, salida: string, p: { whatsapp?: string; imagenesPermitidas?: string[] }): AjusteRevisado {
  const limpio = salida.replace(/^\s*```[a-z]*\s*/i, "").replace(/\s*```\s*$/, "").trim();
  const inicio = limpio.search(/<!DOCTYPE html|<html[\s>]/i);
  let html = inicio >= 0 ? limpio.slice(inicio).trim() : "";
  const rechazo = (motivo: string): AjusteRevisado => ({ ok: false, html: "", avisos: [motivo] });
  if (!html) return rechazo("El modelo no devolvió una página HTML.");
  if (!/<\/html>\s*$/i.test(html)) return rechazo("La página llegó cortada antes de </html>.");
  if (html.length < anterior.length * 0.6) return rechazo("La página ajustada perdió gran parte del contenido.");

  const nuevosScripts = scripts(html).filter((s) => !scripts(anterior).includes(s));
  if (nuevosScripts.length) return rechazo(`El ajuste intentó añadir un script externo (${nuevosScripts[0].slice(0, 80)}).`);
  const permitidas = new Set([...imagenes(anterior), ...(p.imagenesPermitidas ?? [])]);
  const ajenas = imagenes(html).filter((s) => !permitidas.has(s));
  if (ajenas.length) return rechazo(`El ajuste usó una imagen que no es del negocio (${ajenas[0].slice(0, 80)}).`);
  const previas = citas(anterior);
  if (citas(html).some((q) => q.length > 20 && !previas.some((v) => v.includes(q)))) {
    return rechazo("El ajuste añadió o reescribió un testimonio: solo pueden quedar los que ya estaban, textuales.");
  }

  const avisos: string[] = [];
  // El número de WhatsApp no lo decide el modelo: el de la ficha; si no hay, el que ya tenía la página.
  const numero = p.whatsapp || [...anterior.matchAll(WHATSAPP)][0]?.[2];
  if (numero) html = html.replace(WHATSAPP, (_t, pre: string) => pre + numero);
  if (anterior.includes("WEBHOOK_URL_AQUI") && !html.includes("WEBHOOK_URL_AQUI")) return rechazo("El ajuste quitó el marcador del formulario (WEBHOOK_URL_AQUI).");
  if (/type=["']checkbox["']/i.test(anterior) && !/type=["']checkbox["']/i.test(html)) return rechazo("El ajuste quitó la casilla de consentimiento.");
  return { ok: true, html, avisos };
}
