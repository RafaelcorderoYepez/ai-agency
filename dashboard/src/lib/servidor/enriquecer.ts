import "server-only";
import { extraerLogos, tipoLogo, type MarcaWeb } from "../crm/marcaWeb";
import { lookup as dnsLookup } from "node:dns";
import sharp from "sharp";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import zlib from "node:zlib";
import type { Readable } from "node:stream";
import { extraerContactos, ordenarCorreos, type ContactosWeb } from "../crm/contactosWeb";
import { extraerEstilosIncrustados, extraerFotos, extraerFotosCss, extraerHojasEstilo, fusionarFotos, type FotoWeb } from "../crm/fotosWeb";
import type { Lead } from "../crm/tipos";
import { errorCrm, TABLA_LEADS } from "./crm";
import { TABLA_CLIENTES } from "./clientes";
import { supabase } from "./supabase";

// Enriquecimiento de contactos: lee las páginas PÚBLICAS del sitio web de cada lead (inicio y contacto) y
// guarda correos, WhatsApp y redes. Como la URL sale de datos externos (Google Maps, ediciones manuales),
// la descarga está blindada contra SSRF: solo http/https en puertos 80/443, rechaza IPs privadas o
// reservadas EN EL MOMENTO DE CONECTAR (también tras redirecciones), con límites de tiempo, tamaño y saltos.

const MAX_BYTES = 800_000;
const TIMEOUT_MS = 8_000;
const MAX_SALTOS = 3;
const MAX_PAGINAS = 4;

export function esIpPrivada(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const [a, b, c] = ip.split(".").map(Number);
    return (
      a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) || // CGNAT
      (a === 169 && b === 254) || // enlace local / metadatos de nube
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 192 && b === 0 && c === 0) ||
      (a === 198 && (b === 18 || b === 19))
    );
  }
  if (net.isIPv6(ip)) {
    const v = ip.toLowerCase();
    const mapeada = v.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapeada) return esIpPrivada(mapeada[1]);
    return v === "::" || v === "::1" || /^f[cd]/.test(v) || /^fe[89ab]/.test(v) || v.startsWith("ff") || v.startsWith("2001:db8");
  }
  return true;
}

/** Normaliza lo que el usuario escribió como sitio web; null si no es una URL http(s) utilizable. */
export function urlDeSitio(valor: string | null | undefined): URL | null {
  const t = valor?.trim();
  if (!t) return null;
  try {
    const u = new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`);
    if (!/^https?:$/.test(u.protocol) || u.username || u.password) return null;
    if (u.port && u.port !== "80" && u.port !== "443") return null;
    if (net.isIP(u.hostname.replace(/^\[|\]$/g, "")) && esIpPrivada(u.hostname.replace(/^\[|\]$/g, ""))) return null;
    if (!u.hostname.includes(".") && !net.isIP(u.hostname)) return null;
    return u;
  } catch {
    return null;
  }
}

const ERRORES_CERT = /CERT|SELF_SIGNED|UNABLE_TO_VERIFY|ALTNAME|certificate/i;

const TIPOS_HTML = /html|xml|text\/plain/;
const TIPOS_CSS = /css/;

function pedir(url: URL, laxo: boolean, tipos: RegExp = TIPOS_HTML, soloCabecera = false, codificacion: BufferEncoding = "utf8"): Promise<{ status: number; location?: string; tipo: string; cuerpo: string }> {
  return new Promise((resolve, reject) => {
    const lib = url.protocol === "https:" ? https : http;
    const lookup = ((host: string, opts: { all?: boolean }, cb: (...a: unknown[]) => void) => {
      dnsLookup(host, { ...opts, all: true }, (err, addrs) => {
        if (err) return cb(err);
        const ok = (addrs as { address: string; family: number }[]).filter((a) => !esIpPrivada(a.address));
        if (!ok.length) return cb(new Error("Destino no permitido"));
        return opts.all ? cb(null, ok) : cb(null, ok[0].address, ok[0].family);
      });
    }) as never;
    const plazo = setTimeout(() => req.destroy(new Error("Tiempo agotado")), TIMEOUT_MS + 2000);
    const req = lib.request(
      url,
      {
        method: "GET",
        lookup,
        timeout: TIMEOUT_MS,
        rejectUnauthorized: !laxo,
        headers: { "User-Agent": "Mozilla/5.0 (compatible; LectorContactos/1.0)", Accept: tipos === TIPOS_CSS ? "text/css,*/*;q=0.1" : "text/html,application/xhtml+xml", "Accept-Language": "es,en;q=0.8", "Accept-Encoding": "gzip, deflate, br" },
      },
      (res) => {
        const status = res.statusCode ?? 0;
        const tipo = String(res.headers["content-type"] ?? "").toLowerCase();
        if (status >= 300 && status < 400) {
          res.resume();
          clearTimeout(plazo);
          return resolve({ status, location: String(res.headers.location ?? ""), tipo, cuerpo: "" });
        }
        if (status < 200 || status >= 300 || !tipos.test(tipo)) {
          res.resume();
          clearTimeout(plazo);
          return resolve({ status, tipo, cuerpo: "" });
        }
        if (soloCabecera) {
          // Solo interesa saber que existe y es del tipo esperado: no se descarga el cuerpo.
          res.destroy();
          clearTimeout(plazo);
          return resolve({ status, tipo, cuerpo: "ok" });
        }
        const enc = String(res.headers["content-encoding"] ?? "").toLowerCase();
        const flujo: Readable = enc.includes("br") ? res.pipe(zlib.createBrotliDecompress()) : enc.includes("gzip") ? res.pipe(zlib.createGunzip()) : enc.includes("deflate") ? res.pipe(zlib.createInflate()) : res;
        const trozos: Buffer[] = [];
        let n = 0;
        const fin = () => {
          clearTimeout(plazo);
          resolve({ status, tipo, cuerpo: Buffer.concat(trozos).toString(codificacion) });
        };
        flujo.on("data", (t: Buffer) => {
          n += t.length;
          trozos.push(t);
          if (n >= MAX_BYTES) {
            res.destroy();
            flujo.destroy();
            fin();
          }
        });
        flujo.on("end", fin);
        flujo.on("error", (e) => (n ? fin() : (clearTimeout(plazo), reject(e))));
      },
    );
    req.on("timeout", () => req.destroy(new Error("Tiempo agotado")));
    req.on("error", (e) => (clearTimeout(plazo), reject(e)));
    req.end();
  });
}

/** Descarga una página HTML siguiendo hasta 3 redirecciones, revalidando cada destino. null si no se pudo. */
async function descargar(inicial: URL, tipos: RegExp = TIPOS_HTML, soloCabecera = false, codificacion: BufferEncoding = "utf8"): Promise<{ html: string; url: URL } | null> {
  let url = inicial;
  for (let salto = 0; salto <= MAX_SALTOS; salto++) {
    let r;
    try {
      r = await pedir(url, false, tipos, soloCabecera, codificacion);
    } catch (e) {
      if (!ERRORES_CERT.test(`${(e as { code?: string }).code ?? ""} ${(e as Error).message}`)) return null;
      try {
        r = await pedir(url, true, tipos, soloCabecera, codificacion); // certificado vencido o mal puesto: solo se leen datos públicos, sin enviar nada
      } catch {
        return null;
      }
    }
    if (r.status >= 300 && r.status < 400 && r.location) {
      const siguiente = urlDeSitio(new URL(r.location, url).href);
      if (!siguiente) return null;
      url = siguiente;
      continue;
    }
    return r.cuerpo ? { html: r.cuerpo, url } : null;
  }
  return null;
}

export interface ResultadoSitio {
  logos: MarcaWeb["logos"];
  estado: "ok" | "sin_resultados" | "error";
  emails: string[];
  whatsapp: string[];
  redes: ContactosWeb["redes"];
  paginas: string[];
  /** Fotos que el negocio ya publica (solo direcciones y texto descriptivo). */
  fotos: FotoWeb[];
}

/** Lee el inicio del sitio y hasta 3 páginas de contacto; devuelve lo que encontró. Nunca lanza. */
export async function leerSitio(sitio: string, conFotos = false): Promise<ResultadoSitio> {
  const vacio: ResultadoSitio = { estado: "error", emails: [], whatsapp: [], redes: {}, paginas: [], fotos: [], logos: [] };
  const inicio = urlDeSitio(sitio);
  if (!inicio) return vacio;
  const home = await descargar(inicio);
  if (!home) return vacio;
  const todo = extraerContactos(home.html, home.url.href);
  const fotos = conFotos ? extraerFotos(home.html, home.url.href) : [];
  const logos = conFotos ? extraerLogos(home.html, home.url.href) : [];
  // Las fotos grandes (portada, banners) suelen ser fondos CSS: se leen los <style> incrustados y hasta 4 hojas de estilo del mismo sitio.
  const css = conFotos ? extraerFotosCss(extraerEstilosIncrustados(home.html), home.url.href) : [];
  for (const hoja of conFotos ? extraerHojasEstilo(home.html, home.url.href) : []) {
    const u = urlDeSitio(hoja);
    const d = u ? await descargar(u, TIPOS_CSS) : null;
    if (d) css.push(...extraerFotosCss(d.html, d.url.href));
  }
  for (const f of css) if (!fotos.some((g) => g.url === f.url)) fotos.push(f);
  const leidas = [home.url.href];
  const pendientes = todo.paginas.length ? [...todo.paginas] : ["/contacto", "/contact"].map((p) => new URL(p, home.url).href);
  while (pendientes.length && leidas.length < MAX_PAGINAS && !(todo.emails.length && leidas.length >= 2)) {
    const u = urlDeSitio(pendientes.shift());
    if (!u || leidas.includes(u.href)) continue;
    const p = await descargar(u);
    if (!p) continue;
    leidas.push(p.url.href);
    const x = extraerContactos(p.html, p.url.href);
    for (const c of x.emails) if (!todo.emails.includes(c)) todo.emails.push(c);
    for (const w of x.whatsapp) if (!todo.whatsapp.includes(w)) todo.whatsapp.push(w);
    todo.redes = { ...x.redes, ...todo.redes };
    if (conFotos) for (const f of extraerFotos(p.html, p.url.href)) if (!fotos.some((g) => g.url === f.url)) fotos.push(f);
  }
  const emails = ordenarCorreos(todo.emails, home.url.href).slice(0, 5);
  const whatsapp = todo.whatsapp.slice(0, 3);
  const hay = emails.length || whatsapp.length || Object.keys(todo.redes).length;
  return { estado: hay ? "ok" : "sin_resultados", emails, whatsapp, redes: todo.redes, paginas: leidas, fotos: fotos.slice(0, 16), logos };
}

/** Lo que se guarda en leads.datos_prospeccion.contactos_web (sugerencias que el consultor revisa). */
export interface ContactosWebGuardados {
  fecha: string;
  estado: ResultadoSitio["estado"];
  emails: string[];
  whatsapp: string[];
  redes: ContactosWeb["redes"];
  paginas: string[];
}

/** Lo que se guarda en leads.datos_prospeccion.fotos_web: las fotos del sitio que el Agente 5.3 puede usar en la landing. */
export interface FotosWebGuardadas {
  fecha: string;
  estado: "ok" | "sin_fotos" | "error";
  fotos: FotoWeb[];
}
const fotosGuardadas = (r: ResultadoSitio, previas: FotoWeb[] = []): FotosWebGuardadas => {
  const fotos = fusionarFotos(previas, r.fotos);
  return { fecha: new Date().toISOString(), estado: r.estado === "error" && !fotos.length ? "error" : fotos.length ? "ok" : "sin_fotos", fotos };
};
const fotosPrevias = (dp: unknown): FotoWeb[] => ((dp as { fotos_web?: FotosWebGuardadas } | null)?.fotos_web?.fotos ?? []) as FotoWeb[];

/** ¿La imagen existe y es realmente una imagen? (sitios con dominios viejos dejan fondos CSS que ya no cargan). */
async function imagenExiste(url: string): Promise<boolean> {
  const u = urlDeSitio(url);
  if (!u) return false;
  return !!(await descargar(u, /^image\//, true));
}

async function quitarMuertas(fotos: FotoWeb[]): Promise<FotoWeb[]> {
  const vivas: boolean[] = new Array(fotos.length).fill(true);
  let i = 0;
  const obrero = async () => {
    while (i < fotos.length) {
      const k = i++;
      if (fotos[k].origen !== "manual") vivas[k] = await imagenExiste(fotos[k].url);
    }
  };
  await Promise.all(Array.from({ length: 4 }, obrero));
  return fotos.filter((_, k) => vivas[k]);
}

/** Clasifica estas direcciones de logo por sus píxeles. Nunca lanza: lo que no se pueda leer no cuenta. */
export async function tiposDeLogos(urls: (string | undefined)[]): Promise<Required<Pick<MarcaWeb, "blancos" | "oscuros" | "colores" | "fondos">>> {
  const tipos = await Promise.all(
    [...new Set(urls)].slice(0, 10).map(async (url) => {
      const u = url ? urlDeSitio(url) : null;
      const d = u ? await descargar(u, /^image\//, false, "base64") : null;
      if (!d) return null;
      try {
        const { data } = await sharp(Buffer.from(d.html, "base64"), { limitInputPixels: 25_000_000 }).resize({ width: 400, height: 400, fit: "inside", withoutEnlargement: true }).toColourspace("srgb").ensureAlpha().raw().toBuffer({ resolveWithObject: true });
        return { url: url!, tipo: tipoLogo(data) };
      } catch {
        return null;
      }
    }),
  );
  const de = (t: string) => tipos.filter((x) => x?.tipo === t).map((x) => x!.url);
  return { blancos: de("blanco"), oscuros: de("oscuro"), colores: de("color"), fondos: de("fondo") };
}

/**
 * Asegura que el lead tenga sus fotos del sitio leídas (solo las lee si faltan o con `forzar`); no toca correos, redes ni etapa.
 * Es una mejora opcional de la landing: nunca lanza.
 */
export async function asegurarFotosLead(leadId: string, forzar = false): Promise<FotosWebGuardadas | null> {
  try {
    const { data } = await supabase().from(TABLA_LEADS).select("id,sitio_web,datos_prospeccion").eq("id", leadId).maybeSingle<Pick<Lead, "id" | "sitio_web" | "datos_prospeccion">>();
    if (!data?.sitio_web?.trim()) return null;
    const previas = (data.datos_prospeccion as { fotos_web?: FotosWebGuardadas } | null)?.fotos_web;
    const marca = (data.datos_prospeccion as { marca_web?: MarcaWeb } | null)?.marca_web;
    if (previas && marca && !forzar && previas.estado !== "error") return previas;
    const lectura = await leerSitio(data.sitio_web, true);
    lectura.fotos = await quitarMuertas(lectura.fotos);
    const fotos_web = fotosGuardadas(lectura, fotosPrevias(data.datos_prospeccion));
    // Los candidatos se renuevan en cada lectura; lo elegido por el consultor se conserva.
    const marca_web: MarcaWeb | undefined = lectura.estado === "error" ? marca : { ...marca, logos: lectura.logos, whatsapps_sitio: lectura.whatsapp, ...(await tiposDeLogos([...lectura.logos.map((l) => l.url), marca?.logo_fondo_claro, marca?.logo_fondo_oscuro])) };
    await supabase().from(TABLA_LEADS).update({ datos_prospeccion: { ...(data.datos_prospeccion ?? {}), fotos_web, ...(marca_web ? { marca_web } : {}) } }).eq("id", leadId);
    return fotos_web;
  } catch {
    return null;
  }
}

/** Igual que asegurarFotosLead, partiendo del cliente. */
export async function asegurarFotosCliente(clienteId: string, forzar = false): Promise<FotosWebGuardadas | null> {
  try {
    const { data } = await supabase().from(TABLA_CLIENTES).select("lead_id").eq("id", clienteId).maybeSingle<{ lead_id: string }>();
    return data?.lead_id ? await asegurarFotosLead(data.lead_id, forzar) : null;
  } catch {
    return null;
  }
}

/** Enriquece un lead: guarda las sugerencias y rellena SOLO los campos vacíos (correo, redes). Sin actividad en el historial. */
export async function enriquecerLead(lead: Pick<Lead, "id" | "sitio_web" | "email" | "redes" | "datos_prospeccion">): Promise<{ lead: Lead; resultado: ResultadoSitio; correoNuevo: boolean }> {
  const resultado = await leerSitio(lead.sitio_web ?? "");
  const contactos_web: ContactosWebGuardados = { fecha: new Date().toISOString(), estado: resultado.estado, emails: resultado.emails, whatsapp: resultado.whatsapp, redes: resultado.redes, paginas: resultado.paginas.slice(0, 4) };
  const cambios: Record<string, unknown> = { datos_prospeccion: { ...lead.datos_prospeccion, contactos_web } };
  const correoNuevo = !lead.email && resultado.emails.length > 0;
  if (correoNuevo) cambios.email = resultado.emails[0];
  const redes = { ...(lead.redes ?? {}) };
  let redesNuevas = false;
  for (const k of ["instagram", "facebook", "linkedin"] as const) {
    if (redes[k] || !resultado.redes[k]) continue;
    redes[k] = resultado.redes[k];
    redesNuevas = true;
  }
  if (redesNuevas) cambios.redes = redes;
  const { data, error } = await supabase().from(TABLA_LEADS).update(cambios).eq("id", lead.id).select("*").single();
  if (error) throw new Error(errorCrm(error.message));
  return { lead: data as Lead, resultado, correoNuevo };
}

let lotesEnCurso = 0;

/** Enriquece en lote los leads de un proyecto con sitio web que aún no se han revisado (o todos con `forzar`). */
export async function enriquecerProyecto(proyectoId: number, forzar = false): Promise<{ revisados: number; conCorreo: number; sinResultados: number; errores: number; pendientes: number }> {
  if (lotesEnCurso > 0) throw new Error("Ya hay una búsqueda de contactos en curso. Espera a que termine.");
  lotesEnCurso++;
  try {
    const { data, error } = await supabase().from(TABLA_LEADS).select("*").eq("proyecto_id", proyectoId).not("sitio_web", "is", null).not("etapa", "in", "(ganado,perdido)");
    if (error) throw new Error(errorCrm(error.message));
    const candidatos = ((data ?? []) as Lead[]).filter((l) => l.sitio_web?.trim() && (forzar || !(l.datos_prospeccion as { contactos_web?: unknown })?.contactos_web));
    const lote = candidatos.slice(0, 80);
    const r = { revisados: 0, conCorreo: 0, sinResultados: 0, errores: 0, pendientes: candidatos.length - lote.length };
    let i = 0;
    const obrero = async () => {
      while (i < lote.length) {
        const lead = lote[i++];
        try {
          const x = await enriquecerLead(lead);
          r.revisados++;
          if (x.correoNuevo) r.conCorreo++;
          if (x.resultado.estado === "sin_resultados") r.sinResultados++;
          if (x.resultado.estado === "error") r.errores++;
        } catch {
          r.errores++;
        }
      }
    };
    await Promise.all(Array.from({ length: 4 }, obrero));
    return r;
  } finally {
    lotesEnCurso--;
  }
}
