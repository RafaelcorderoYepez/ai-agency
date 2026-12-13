// Marca del negocio para la landing del cliente (puro): logos publicados en su sitio y número de WhatsApp.
import { sanearFotos } from "./fotosWeb";

export interface MarcaWeb {
  /** Candidatos hallados en el sitio. */
  logos: { url: string; alt: string }[];
  /** Números de WhatsApp enlazados en el sitio (solo dígitos). */
  whatsapps_sitio: string[];
  /** Logos que, mirando sus píxeles, son blancos sobre transparente (el nombre del archivo no siempre lo dice). */
  blancos?: string[];
  /** Elegidos por el consultor: solo estos logos llegan a la landing. */
  logo_fondo_claro?: string;
  logo_fondo_oscuro?: string;
  whatsapp?: string;
  /** Cabecera de la landing en fondo oscuro, con el logo para fondo oscuro. */
  cabecera_oscura?: boolean;
}

const atributo = (tag: string, nombre: string): string | undefined => {
  const m = tag.match(new RegExp(`(?<![\\w-])${nombre}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, "i"));
  return (m?.[1] ?? m?.[2] ?? m?.[3])?.trim().replace(/&amp;/g, "&") || undefined;
};
const AJENOS = /(visa|mastercard|webpay|paypal|facebook|instagram|whatsapp|youtube|tiktok|linkedin|twitter|google)/i;

/** URLs que los datos estructurados del sitio (JSON-LD, clave `logo`) declaran como logo. */
function logosDeclarados(html: string): string[] {
  const nodos: Record<string, unknown>[] = [];
  const recorrer = (v: unknown, hondo: number) => {
    if (!v || typeof v !== "object" || hondo > 8 || nodos.length > 500) return;
    if (Array.isArray(v)) return v.forEach((x) => recorrer(x, hondo + 1));
    nodos.push(v as Record<string, unknown>);
    Object.values(v).forEach((x) => recorrer(x, hondo + 1));
  };
  for (const m of html.matchAll(/<script\b[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      recorrer(JSON.parse(m[1]), 0);
    } catch {
      /* JSON mal formado: se ignora */
    }
  }
  const urlDe = (v: unknown, hondo = 0): string | undefined => {
    if (typeof v === "string") return v;
    if (!v || typeof v !== "object" || hondo > 2) return undefined;
    const o = v as Record<string, unknown>;
    const directa = o.url ?? o.contentUrl;
    if (typeof directa === "string") return directa;
    // `{"@id": "…#logo"}` apunta a otro nodo del grafo.
    return urlDe(nodos.find((n) => n !== o && n["@id"] === o["@id"] && (n.url || n.contentUrl)), hondo + 1);
  };
  return nodos.map((n) => urlDe(n.logo)).filter((u): u is string => !!u);
}

/** Imágenes del propio sitio cuyo archivo, `alt` o clase dicen «logo». */
export function extraerLogos(html: string, base: string, max = 8): MarcaWeb["logos"] {
  let host = "";
  try {
    host = new URL(base).hostname.replace(/^www\./i, "").toLowerCase();
  } catch {
    return [];
  }
  const salida: MarcaWeb["logos"] = [];
  const agregar = (src: string, alt: string) => {
    if (salida.length >= max || src.startsWith("data:")) return;
    let u: URL;
    try {
      u = new URL(src, base);
    } catch {
      return;
    }
    const h = u.hostname.replace(/^www\./i, "").toLowerCase();
    if (!/^https?:$/.test(u.protocol) || u.username || (h !== host && !h.endsWith(`.${host}`))) return;
    if (!/\.(png|svg|webp|jpe?g)$/i.test(u.pathname) || u.href.length > 500) return;
    if (!salida.some((x) => x.url === u.href)) salida.push({ url: u.href, alt });
  };
  const recorte = html.slice(0, 1_500_000);
  for (const m of recorte.matchAll(/<img\b[^>]*>/gi)) {
    const tag = m[0];
    const src = atributo(tag, "data-src") ?? atributo(tag, "data-lazy-src") ?? atributo(tag, "src");
    const alt = (atributo(tag, "alt") ?? "").replace(/\s+/g, " ").slice(0, 120);
    const pistas = `${src?.split("/").pop()} ${alt} ${atributo(tag, "class") ?? ""}`;
    if (src && /logo/i.test(pistas) && !AJENOS.test(pistas)) agregar(src, alt);
  }
  for (const u of logosDeclarados(recorte)) agregar(u, "");
  return salida;
}

/** ¿Los píxeles (RGBA) son una silueta blanca sobre transparente? Con fondo opaco no cuenta: ahí el logo se ve. */
export function esSiluetaBlanca(rgba: Uint8Array): boolean {
  let visibles = 0;
  let claros = 0;
  for (let i = 0; i + 3 < rgba.length; i += 4) {
    if (rgba[i + 3] < 128) continue;
    visibles++;
    if (0.2126 * rgba[i] + 0.7152 * rgba[i + 1] + 0.0722 * rgba[i + 2] > 200) claros++;
  }
  const total = rgba.length / 4;
  return visibles > 0 && total - visibles > total * 0.1 && claros > visibles * 0.9;
}

/** Un logo blanco (por sus píxeles o por el nombre del archivo) sobre fondo claro se muestra en negro con `filter: brightness(0)`. */
export const esLogoBlanco = (url: string, blancos: string[] = []): boolean => blancos.includes(url) || /(blanco|white)/i.test(url.split("?")[0].split("/").pop() ?? "");

/** Sugerencia: un logo blanco va sobre fondo oscuro; el resto, sobre fondo claro. */
export function sugerirLogos(logos: MarcaWeb["logos"], blancos: string[] = []): { claro: string; oscuro: string } {
  const esBlanco = (l: { url: string; alt: string }) => blancos.includes(l.url) || /(blanco|white|light)/i.test(`${l.url.split("/").pop()} ${l.alt}`);
  const claros = logos.filter((l) => !esBlanco(l));
  const claro = claros.find((l) => /(negro|black|dark|color|horizontal)/i.test(l.url)) ?? claros[0];
  return { claro: claro?.url ?? "", oscuro: logos.find(esBlanco)?.url ?? "" };
}

const urlSegura = (v: unknown): string => sanearFotos([{ url: v }], 1)[0]?.url ?? "";
export const digitosWhatsApp = (v: unknown): string => {
  const d = typeof v === "string" ? v.replace(/\D/g, "") : "";
  return d.length >= 8 && d.length <= 15 ? d : "";
};

/** Lo que elige el consultor (llega del navegador). Lo vacío o inválido se descarta. */
export function sanearEleccion(crudo: unknown): Pick<MarcaWeb, "logo_fondo_claro" | "logo_fondo_oscuro" | "whatsapp" | "cabecera_oscura"> {
  const r = (crudo && typeof crudo === "object" ? crudo : {}) as Record<string, unknown>;
  const claro = urlSegura(r.logo_fondo_claro);
  const oscuro = urlSegura(r.logo_fondo_oscuro);
  const whatsapp = digitosWhatsApp(r.whatsapp);
  return { ...(claro ? { logo_fondo_claro: claro } : {}), ...(oscuro ? { logo_fondo_oscuro: oscuro } : {}), ...(whatsapp ? { whatsapp } : {}), ...(r.cabecera_oscura === true ? { cabecera_oscura: true } : {}) };
}
