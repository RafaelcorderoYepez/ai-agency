// Extracción de contactos públicos desde el HTML del sitio web de un negocio. Funciones puras (sin red),
// así se pueden probar con HTML de ejemplo. La descarga, con sus protecciones, vive en lib/servidor/enriquecer.ts.

export interface ContactosWeb {
  emails: string[];
  /** Solo dígitos, con prefijo de país (como en wa.me). */
  whatsapp: string[];
  redes: { instagram?: string; facebook?: string; linkedin?: string };
  /** Enlaces del mismo sitio que probablemente tienen datos de contacto (contacto, nosotros…). */
  paginas: string[];
}

const EXT_NO_CORREO = new Set(["png", "jpg", "jpeg", "gif", "svg", "webp", "avif", "ico", "css", "js", "mjs", "map", "woff", "woff2", "ttf", "eot", "otf", "mp4", "webm", "pdf", "json", "xml"]);
const DOMINIOS_FALSOS = /(^|\.)(example\.(com|org|net)|domain\.com|email\.com|sentry\.io|sentry-next\.wixpress\.com|wixpress\.com|wix\.com|godaddy\.com|yoursite\.com|yourdomain\.com|tudominio\.com|tusitio\.com|tuempresa\.com|correo\.com|mail\.com|test\.com|localhost|schema\.org|w3\.org)$/i;
const LOCAL_FALSOS = /^(no-?reply|donotreply|do-not-reply|mailer-daemon|postmaster|webmaster|abuse|usuario|user|username|nombre|name|tucorreo|tu-correo|tuemail|your-?email|yourname|email|correo|ejemplo|example|test|prueba|admin@wp)$/i;
const WEBMAIL = /(^|\.)(gmail\.com|googlemail\.com|hotmail\.[a-z.]+|outlook\.[a-z.]+|live\.[a-z.]+|yahoo\.[a-z.]+|icloud\.com|me\.com|msn\.com|proton\.me|protonmail\.com)$/i;
const PREFIJOS_BUENOS = /^(contacto|contact|info|informes|informacion|ventas|comercial|hola|hello|administracion|admin|atencion|consultas|gerencia|reservas|citas)/i;

const RE_CORREO = /[a-z0-9][a-z0-9._%+-]{0,63}@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*\.[a-z]{2,24}/gi;

/** Decodifica el correo que Cloudflare ofusca en `data-cfemail="<hex>"` (muy común en sitios de pymes). */
export function decodificarCfEmail(hex: string): string | null {
  if (!/^[0-9a-f]{4,}$/i.test(hex) || hex.length % 2) return null;
  const clave = parseInt(hex.slice(0, 2), 16);
  let salida = "";
  for (let i = 2; i < hex.length; i += 2) salida += String.fromCharCode(parseInt(hex.slice(i, i + 2), 16) ^ clave);
  return salida;
}

const NOMBRADAS: Record<string, string> = { commat: "@", period: ".", amp: "&", lowbar: "_", hyphen: "-", dash: "-", plus: "+" };
function decodificarHtml(html: string): string {
  return html
    .replace(/&#(\d{1,6});|&#x([0-9a-f]{1,5});|&([a-z]{2,8});/gi, (m, dec: string | undefined, hex: string | undefined, nombre: string | undefined) => {
      if (nombre) return NOMBRADAS[nombre.toLowerCase()] ?? m;
      const cp = dec !== undefined ? Number(dec) : parseInt(hex ?? "", 16);
      return Number.isFinite(cp) && cp > 0 && cp < 0x110000 ? String.fromCodePoint(cp) : m;
    })
    .replace(/%40/g, "@")
    .replace(/\s*(?:\[|\()\s*(?:at|arroba)\s*(?:\]|\))\s*/gi, "@");
}

/** ¿Es un correo plausible (no una imagen, un marcador de posición ni una dirección técnica)? */
export function correoValido(correo: string): boolean {
  const c = correo.toLowerCase();
  const [local, dominio] = c.split("@");
  if (!local || !dominio || local.length > 64 || c.length > 120) return false;
  const tld = dominio.split(".").pop() ?? "";
  if (EXT_NO_CORREO.has(tld)) return false;
  if (DOMINIOS_FALSOS.test(dominio) || LOCAL_FALSOS.test(local)) return false;
  if (/\.(png|jpe?g|gif|svg|webp)$/i.test(local) || /^\d+x\d*$|^\d+x$/i.test(local)) return false; // "logo@2x.png"
  if (/^[0-9a-f]{24,}$/i.test(local)) return false; // hashes
  return true;
}

const hostDe = (u: string): string => {
  try {
    return new URL(u).hostname.replace(/^www\./i, "").toLowerCase();
  } catch {
    return "";
  }
};

export function extraerContactos(htmlOriginal: string, base: string): ContactosWeb {
  const html = htmlOriginal.slice(0, 1_500_000);
  const hostBase = hostDe(base);

  // Correos: cfemail + mailto + texto/JSON-LD (tras decodificar entidades).
  const crudos: string[] = [];
  for (const m of html.matchAll(/data-cfemail=["']([0-9a-f]+)["']/gi)) {
    const c = decodificarCfEmail(m[1]);
    if (c) crudos.push(c);
  }
  const texto = decodificarHtml(html);
  for (const m of texto.matchAll(/mailto:([^"'\s<>?]+)/gi)) crudos.push(decodeURIComponent(m[1]).trim());
  for (const m of texto.matchAll(RE_CORREO)) crudos.push(m[0]);
  const vistos = new Set<string>();
  const emails: string[] = [];
  for (const c of crudos) {
    const k = c.toLowerCase().replace(/^[^a-z0-9]+/, "").replace(/[^a-z0-9]+$/, "");
    if (!k.includes("@") || vistos.has(k) || !correoValido(k)) continue;
    vistos.add(k);
    emails.push(k);
  }

  // WhatsApp (solo dígitos).
  const whatsapp: string[] = [];
  for (const m of texto.matchAll(/(?:wa\.me\/|api\.whatsapp\.com\/send\/?\?(?:[^"'\s]*?&)?phone=|web\.whatsapp\.com\/send\?(?:[^"'\s]*?&)?phone=|whatsapp:\/\/send\?(?:[^"'\s]*?&)?phone=)\+?(\d{8,15})/gi)) {
    if (!whatsapp.includes(m[1])) whatsapp.push(m[1]);
  }

  // Redes: la primera de cada tipo, con páginas de perfil (no botones de compartir ni publicaciones).
  const redes: ContactosWeb["redes"] = {};
  const ig = texto.match(/instagram\.com\/(?!(?:p|reel|reels|explore|accounts|share|sharer|stories|tv|direct|about|legal|developer)\b)([A-Za-z0-9._]{2,30})(?=[/"'?#\s<])/i);
  if (ig) redes.instagram = `https://www.instagram.com/${ig[1]}/`;
  const fb = texto.match(/facebook\.com\/(?!(?:sharer|share|plugins|dialog|tr|login|groups|events|watch|policies|privacy|help|pages|people|photo|story|hashtag|reel|marketplace|business|legal)\b)(profile\.php\?id=\d{5,}|[A-Za-z0-9.\-]{3,80})(?=[/"'?#&\s<])/i);
  if (fb) redes.facebook = `https://www.facebook.com/${fb[1]}`;
  const li = texto.match(/linkedin\.com\/(company|in)\/([A-Za-z0-9\-_%]{2,80})(?=[/"'?#\s<])/i);
  if (li) redes.linkedin = `https://www.linkedin.com/${li[1].toLowerCase()}/${li[2]}/`;

  // Páginas de contacto del mismo sitio.
  const paginas: string[] = [];
  for (const m of html.matchAll(/<a\b[^>]*?href=["']([^"'#]+)(?:#[^"']*)?["'][^>]*>([\s\S]{0,200}?)<\/a>/gi)) {
    const href = m[1].trim();
    const rotulo = m[2].replace(/<[^>]*>/g, " ");
    if (!/contact|cont[aá]ct|nosotros|qui[eé]nes|about|equipo|ubicaci|escr[ií]benos/i.test(`${href} ${rotulo}`)) continue;
    let u: URL;
    try {
      u = new URL(href, base);
    } catch {
      continue;
    }
    if (!/^https?:$/.test(u.protocol) || hostDe(u.href) !== hostBase) continue;
    if (/\.(pdf|jpe?g|png|gif|zip|docx?|xlsx?)$/i.test(u.pathname)) continue;
    u.hash = "";
    const limpio = u.href;
    if (limpio !== base && !paginas.includes(limpio)) paginas.push(limpio);
    if (paginas.length >= 5) break;
  }

  return { emails, whatsapp, redes, paginas };
}

/** Ordena los correos de más a menos probable de ser el de contacto del negocio. */
export function ordenarCorreos(emails: string[], sitio: string): string[] {
  const host = hostDe(/^https?:\/\//i.test(sitio) ? sitio : `https://${sitio}`);
  const puntos = (c: string): number => {
    const [local, dom] = c.split("@");
    const delSitio = !!host && (dom === host || dom.endsWith(`.${host}`) || host.endsWith(`.${dom}`));
    return (delSitio ? 4 : WEBMAIL.test(dom) ? 2 : 1) + (PREFIJOS_BUENOS.test(local) ? 0.5 : 0);
  };
  return emails.map((c, i) => ({ c, i, p: puntos(c) })).sort((a, b) => b.p - a.p || a.i - b.i).map((x) => x.c);
}
