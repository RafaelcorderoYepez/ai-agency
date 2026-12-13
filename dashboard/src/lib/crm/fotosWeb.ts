// Extracción de las fotos que un negocio ya publica en su sitio web. Funciones puras (sin red); la descarga del HTML,
// con sus protecciones, vive en lib/servidor/enriquecer.ts. Solo se guardan direcciones y texto descriptivo, nunca el archivo.

export interface FotoWeb {
  url: string;
  /** Texto alternativo declarado en el sitio (puede venir vacío). */
  alt: string;
  /** Último título (h1–h4) antes de la imagen: da contexto cuando el alt está vacío. En imágenes de fondo, el selector CSS. */
  seccion: string;
  /** De dónde salió: etiqueta <img>, fondo CSS, o agregada a mano por el consultor. */
  origen?: "img" | "css" | "manual";
  /** Texto que escribe el consultor sobre qué muestra la foto; manda sobre `alt`. */
  descripcion?: string;
  /** El consultor puede excluirla de la landing (por defecto se usa). */
  usar?: boolean;
  /** Ancho y alto declarados, si el sitio los indica. */
  ancho?: number;
  alto?: number;
}

const EXT_FOTO = /\.(jpe?g|png|webp|avif)$/i;
// Elementos de interfaz o marca, no fotografías del negocio.
const PALABRAS_NO_FOTO = new Set(["logo", "logos", "icon", "icons", "icono", "iconos", "sprite", "favicon", "placeholder", "blank", "pixel", "spacer", "loader", "loading", "flag", "bandera", "badge", "sello", "payment", "webpay", "visa", "mastercard", "whatsapp", "facebook", "instagram", "twitter", "youtube", "linkedin", "tiktok", "reviews", "review", "rating", "star", "stars", "estrella", "estrellas", "arrow", "flecha", "pattern", "textura", "emoji", "captcha", "fbpx"]);
const HOSTS_RASTREO = /(facebook\.com\/tr|google-analytics|googletagmanager|doubleclick|googleadservices|bat\.bing|hotjar|clarity\.ms|linkedin\.com\/px)/i;

const NOMBRADAS: Record<string, string> = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " ", iexcl: "¡", iquest: "¿", aacute: "á", eacute: "é", iacute: "í", oacute: "ó", uacute: "ú", ntilde: "ñ", uuml: "ü", Aacute: "Á", Eacute: "É", Iacute: "Í", Oacute: "Ó", Uacute: "Ú", Ntilde: "Ñ" };
function decodificar(s: string): string {
  return s.replace(/&#(\d{1,6});|&#x([0-9a-f]{1,5});|&([a-z]{2,8});/gi, (m, dec?: string, hex?: string, nombre?: string) => {
    if (nombre) return NOMBRADAS[nombre] ?? NOMBRADAS[nombre.toLowerCase()] ?? m;
    const cp = dec !== undefined ? Number(dec) : parseInt(hex ?? "", 16);
    return Number.isFinite(cp) && cp > 0 && cp < 0x110000 ? String.fromCodePoint(cp) : m;
  });
}

const atributo = (tag: string, nombre: string): string | undefined => {
  const m = tag.match(new RegExp(`\\s${nombre}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"));
  return m ? decodificar(m[1] ?? m[2] ?? m[3] ?? "") : undefined;
};

/** De un `srcset`, la URL del candidato más grande. */
function mayorDeSrcset(srcset: string): string | undefined {
  let mejor: { url: string; peso: number } | undefined;
  for (const parte of srcset.split(/,\s+(?=\S)/)) {
    const [url, desc] = parte.trim().split(/\s+/);
    if (!url || url.startsWith("data:")) continue;
    const peso = desc ? parseFloat(desc) || 0 : 0;
    if (!mejor || peso >= mejor.peso) mejor = { url, peso };
  }
  return mejor?.url;
}

function absoluta(url: string, base: string): string | null {
  const limpio = url.trim();
  if (!limpio || limpio.startsWith("data:") || limpio.startsWith("blob:")) return null;
  try {
    const u = new URL(limpio, base);
    if (!/^https?:$/.test(u.protocol) || u.username || u.password) return null;
    u.hash = "";
    return u.href;
  } catch {
    return null;
  }
}

function nombreArchivo(url: string): string {
  try {
    return decodeURIComponent(new URL(url).pathname.split("/").pop() ?? "").replace(/\.[a-z0-9]+$/i, "");
  } catch {
    return "";
  }
}

/** ¿Parece una miniatura de WordPress (`-150x150.jpg`) o un recurso diminuto? */
function esMiniatura(url: string, ancho?: number, alto?: number): boolean {
  const m = nombreArchivo(url).match(/-(\d{2,4})x(\d{2,4})$/);
  if (m && (Number(m[1]) < 400 || Number(m[2]) < 300)) return true;
  if (ancho !== undefined && ancho < 300) return true;
  if (alto !== undefined && alto < 200) return true;
  return false;
}

export function extraerFotos(htmlOriginal: string, base: string, max = 12): FotoWeb[] {
  const html = htmlOriginal.slice(0, 1_500_000);
  const titulos = [...html.matchAll(/<h[1-4]\b[^>]*>([\s\S]{0,300}?)<\/h[1-4]>/gi)].map((m) => ({ pos: m.index ?? 0, texto: decodificar(m[1].replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim() })).filter((t) => t.texto);
  const seccionEn = (pos: number): string => {
    let ultimo = "";
    for (const t of titulos) {
      if (t.pos > pos) break;
      ultimo = t.texto;
    }
    return ultimo.slice(0, 120);
  };

  const candidatas: { url: string; alt: string; pos: number; ancho?: number; alto?: number; og?: boolean }[] = [];
  const agregar = (crudo: string | undefined, alt: string, pos: number, ancho?: number, alto?: number, og = false) => {
    const url = crudo ? absoluta(crudo, base) : null;
    if (url) candidatas.push({ url, alt: alt.replace(/\s+/g, " ").trim(), pos, ancho, alto, og });
  };

  for (const m of html.matchAll(/<img\b[^>]*>/gi)) {
    const tag = m[0];
    const pos = m.index ?? 0;
    const ancho = Number(atributo(tag, "width")) || undefined;
    const alto = Number(atributo(tag, "height")) || undefined;
    const alt = atributo(tag, "alt") ?? "";
    // Los plugins de carga diferida dejan en `src` un marcador (data:) y la imagen real en data-src / data-lazy-src…
    const fuente =
      atributo(tag, "data-src") ?? atributo(tag, "data-lazy-src") ?? atributo(tag, "data-original") ?? atributo(tag, "data-lazy") ??
      mayorDeSrcset(atributo(tag, "data-srcset") ?? atributo(tag, "data-lazy-srcset") ?? "") ??
      mayorDeSrcset(atributo(tag, "srcset") ?? "") ??
      atributo(tag, "src");
    agregar(fuente, alt, pos, ancho, alto);
  }
  for (const m of html.matchAll(/<source\b[^>]*>/gi)) agregar(mayorDeSrcset(atributo(m[0], "srcset") ?? atributo(m[0], "data-srcset") ?? ""), "", m.index ?? 0);
  for (const m of html.matchAll(/<meta\b[^>]*\bproperty\s*=\s*["']og:image["'][^>]*>/gi)) agregar(atributo(m[0], "content"), "", 0, undefined, undefined, true);
  for (const m of html.matchAll(/(?:style\s*=\s*["'][^"']*|data-bg(?:-image)?\s*=\s*["'])[^"']*?url\(\s*["']?([^"')\s]+)/gi)) agregar(m[1], "", m.index ?? 0);

  const vistas = new Set<string>();
  const fotos: FotoWeb[] = [];
  for (const c of candidatas) {
    if (HOSTS_RASTREO.test(c.url)) continue;
    const ruta = (() => { try { return new URL(c.url).pathname; } catch { return ""; } })();
    // La imagen de redes (og:image) puede ser un endpoint dinámico sin extensión: no sirve como foto estable.
    if (!EXT_FOTO.test(ruta)) continue;
    if (`${nombreArchivo(c.url)} ${c.alt}`.toLowerCase().split(/[^a-z0-9ñáéíóú]+/).some((p) => PALABRAS_NO_FOTO.has(p))) continue;
    if (esMiniatura(c.url, c.ancho, c.alto)) continue;
    const clave = c.url.replace(/\?.*$/, "").toLowerCase();
    if (vistas.has(clave)) continue;
    vistas.add(clave);
    fotos.push({ url: c.url, alt: c.alt.slice(0, 160), seccion: c.og ? "" : seccionEn(c.pos), origen: "img", ...(c.ancho ? { ancho: c.ancho } : {}), ...(c.alto ? { alto: c.alto } : {}) });
  }
  // Primero las que se pueden identificar (tienen texto alternativo o están bajo un título).
  const puntos = (f: FotoWeb) => (f.alt ? 2 : 0) + (f.seccion ? 1 : 0);
  return fotos.map((f, i) => ({ f, i })).sort((a, b) => puntos(b.f) - puntos(a.f) || a.i - b.i).map((x) => x.f).slice(0, max);
}

/** Hojas de estilo del mismo sitio (no librerías de iconos o animaciones) que conviene leer para hallar imágenes de fondo. */
export function extraerHojasEstilo(html: string, base: string, max = 4): string[] {
  let host = "";
  try {
    host = new URL(base).hostname.replace(/^www\./i, "").toLowerCase();
  } catch {
    return [];
  }
  const urls: string[] = [];
  for (const m of html.slice(0, 1_500_000).matchAll(/<link\b[^>]*>/gi)) {
    const tag = m[0];
    if (!/\brel\s*=\s*["']?stylesheet/i.test(tag)) continue;
    const href = atributo(tag, "href");
    const url = href ? absoluta(href, base) : null;
    if (!url) continue;
    let u: URL;
    try {
      u = new URL(url);
    } catch {
      continue;
    }
    const h = u.hostname.replace(/^www\./i, "").toLowerCase();
    if (h !== host && !h.endsWith(`.${host}`)) continue;
    if (/(fontawesome|font-awesome|bootstrap|animate|swiper|slick|dashicons|emoji|gutenberg|block-library|wp-includes)/i.test(u.pathname)) continue;
    if (!urls.includes(url)) urls.push(url);
  }
  return urls.slice(0, max);
}

const PALABRAS_SELECTOR_VACIAS = new Set(["block", "section", "column", "columns", "container", "hover", "after", "before", "first", "last", "child", "wrapper", "inner", "outer", "image", "background"]);
/** El selector CSS solo sirve de pista si trae una palabra con sentido (`.dentart-big-cta`); `#div_block-34-9` es ruido. */
const selectorUtil = (selector: string): string =>
  selector.toLowerCase().split(/[^a-zñáéíóú]+/).some((w) => w.length >= 4 && !PALABRAS_SELECTOR_VACIAS.has(w)) ? selector.slice(0, 80) : "";

/** Una foto de fondo no trae `alt`: se usa el nombre del archivo ("Alineadores-Invisalign-1.jpg" → "Alineadores Invisalign") como pista de qué muestra. Vacío si no dice nada. */
function descripcionDeArchivo(url: string): string {
  const palabras = nombreArchivo(url)
    .replace(/\.[a-z0-9]+$/i, "")
    .replace(/%[0-9a-f]{2}/gi, " ")
    .split(/[^a-zñáéíóú]+/i)
    .filter((w) => w.length >= 3);
  const texto = palabras.join(" ");
  return texto.length >= 6 ? texto.slice(0, 80) : "";
}

/** Imágenes de fondo (`background[-image]: url(...)`) de una hoja de estilo o de un bloque <style>. */
export function extraerFotosCss(css: string, base: string, max = 12): FotoWeb[] {
  const fotos: FotoWeb[] = [];
  const vistas = new Set<string>();
  for (const regla of css.slice(0, 1_500_000).matchAll(/([^{}]{1,300})\{([^{}]*)\}/g)) {
    const selector = regla[1].replace(/\/\*[\s\S]*?\*\//g, " ").replace(/\s+/g, " ").trim().split(/[;}]/).pop()?.trim() ?? "";
    for (const m of regla[2].matchAll(/background(?:-image)?\s*:[^;]*?url\(\s*["']?([^"')\s]+)["']?\s*\)/gi)) {
      const url = absoluta(m[1], base);
      if (!url || HOSTS_RASTREO.test(url)) continue;
      const ruta = (() => { try { return new URL(url).pathname; } catch { return ""; } })();
      if (!EXT_FOTO.test(ruta)) continue;
      if (`${nombreArchivo(url)} ${selector}`.toLowerCase().split(/[^a-z0-9ñáéíóú]+/).some((w) => PALABRAS_NO_FOTO.has(w))) continue;
      if (esMiniatura(url)) continue;
      const clave = url.replace(/\?.*$/, "").toLowerCase();
      if (vistas.has(clave)) continue;
      vistas.add(clave);
      fotos.push({ url, alt: descripcionDeArchivo(url), seccion: selectorUtil(selector), origen: "css" });
      if (fotos.length >= max) return fotos;
    }
  }
  return fotos;
}

/** Bloques <style> incrustados en el HTML. */
export function extraerEstilosIncrustados(html: string): string {
  return [...html.slice(0, 1_500_000).matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join("\n");
}

const limitar = (v: unknown, n: number): string => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, n) : "");

/** Valida la lista que llega del navegador: solo http(s), sin credenciales, textos acotados, sin duplicados. */
export function sanearFotos(crudo: unknown, max = 24): FotoWeb[] {
  if (!Array.isArray(crudo)) return [];
  const vistas = new Set<string>();
  const salida: FotoWeb[] = [];
  for (const x of crudo) {
    if (!x || typeof x !== "object") continue;
    const r = x as Record<string, unknown>;
    const url = typeof r.url === "string" && r.url.length <= 500 ? absoluta(r.url, "https://x.invalid/") : null;
    if (!url || /^https:\/\/x\.invalid/.test(url)) continue;
    const clave = url.replace(/\?.*$/, "").toLowerCase();
    if (vistas.has(clave)) continue;
    vistas.add(clave);
    const origen = r.origen === "css" || r.origen === "img" ? r.origen : "manual";
    const ancho = Number(r.ancho), alto = Number(r.alto);
    const f: FotoWeb = { url, alt: limitar(r.alt, 160), seccion: limitar(r.seccion, 120), origen };
    const descripcion = limitar(r.descripcion, 200);
    if (descripcion) f.descripcion = descripcion;
    if (r.usar === false) f.usar = false;
    if (Number.isInteger(ancho) && ancho > 0 && ancho <= 10000) f.ancho = ancho;
    if (Number.isInteger(alto) && alto > 0 && alto <= 10000) f.alto = alto;
    salida.push(f);
    if (salida.length >= max) break;
  }
  return salida;
}

/** Une una relectura del sitio con la lista que ya tenía el consultor, conservando sus descripciones, exclusiones y fotos agregadas a mano. */
export function fusionarFotos(previas: FotoWeb[], nuevas: FotoWeb[], max = 24): FotoWeb[] {
  const clave = (u: string) => u.replace(/\?.*$/, "").toLowerCase();
  const previo = new Map(previas.map((f) => [clave(f.url), f]));
  const enNuevas = new Set(nuevas.map((f) => clave(f.url)));
  const fusion = nuevas.map((f) => {
    const p = previo.get(clave(f.url));
    return p ? { ...f, ...(p.descripcion ? { descripcion: p.descripcion } : {}), ...(p.usar === false ? { usar: false } : {}) } : f;
  });
  for (const p of previas) if (p.origen === "manual" && !enNuevas.has(clave(p.url))) fusion.push(p);
  return fusion.slice(0, max);
}

/** Las que se envían al Agente 5.3: solo las incluidas, con la descripción del consultor como texto alternativo. */
export function fotosParaLanding(fotos: FotoWeb[], max = 16): { url: string; alt: string; seccion: string; ancho?: number; alto?: number }[] {
  return fotos
    .filter((f) => f.usar !== false)
    .slice(0, max)
    .map((f) => ({ url: f.url, alt: f.descripcion || f.alt, seccion: f.seccion, ...(f.ancho ? { ancho: f.ancho } : {}), ...(f.alto ? { alto: f.alto } : {}) }));
}
