// Extracción de las fotos que un negocio ya publica en su sitio web. Funciones puras (sin red); la descarga del HTML,
// con sus protecciones, vive en lib/servidor/enriquecer.ts. Solo se guardan direcciones y texto descriptivo, nunca el archivo.

export interface FotoWeb {
  url: string;
  /** Texto alternativo declarado en el sitio (puede venir vacío). */
  alt: string;
  /** Último título (h1–h4) antes de la imagen: da contexto cuando el alt está vacío. */
  seccion: string;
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
    fotos.push({ url: c.url, alt: c.alt.slice(0, 160), seccion: c.og ? "" : seccionEn(c.pos), ...(c.ancho ? { ancho: c.ancho } : {}), ...(c.alto ? { alto: c.alto } : {}) });
  }
  // Primero las que se pueden identificar (tienen texto alternativo o están bajo un título).
  const puntos = (f: FotoWeb) => (f.alt ? 2 : 0) + (f.seccion ? 1 : 0);
  return fotos.map((f, i) => ({ f, i })).sort((a, b) => puntos(b.f) - puntos(a.f) || a.i - b.i).map((x) => x.f).slice(0, max);
}
