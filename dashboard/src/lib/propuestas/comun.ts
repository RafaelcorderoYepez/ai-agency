// Piezas comunes de las dos propuestas (la de plantilla del Panel de Consultor y la personalizada
// del Agente 4.2): datos de la agencia, impuesto por país, cumplimiento regulatorio y tabla de inversión.
// Los precios son NETOS: el impuesto del país se suma aparte.
import { importe } from "../diagnostico/precios";
import { canalesOfrecidos, PLANES, precioEn, type CanalId, type PlanId } from "../hablahora/planes";

// ── Agencia (tabla public.agencia, una fila) ─────────────────────────────────
export interface Agencia {
  nombre_comercial: string | null;
  lema: string | null;
  razon_social: string | null;
  identificador_fiscal: string | null;
  email: string | null;
  telefonos: string | null;
  web: string | null;
  direccion: string | null;
  /** data URL de la imagen (PNG, JPG, WebP o SVG). */
  logo: string | null;
  /** data URL del logo para fondos oscuros (survey en modo oscuro). null = se usa `logo`. */
  logo_oscuro: string | null;
  /** #rrggbb: color primario del documento (títulos, barra del membrete, total). */
  color_marca: string | null;
  /** #rrggbb: acento (barras de sección, destacados, etiquetas). null = el primario. */
  color_acento: string | null;
  firmante_nombre: string | null;
  firmante_cargo: string | null;
  validez_dias: number;
  nota_confidencialidad: string | null;
}

export const CAMPOS_AGENCIA = [
  "nombre_comercial", "lema", "razon_social", "identificador_fiscal", "email", "telefonos", "web", "direccion",
  "logo", "logo_oscuro", "color_marca", "color_acento", "firmante_nombre", "firmante_cargo", "validez_dias", "nota_confidencialidad",
] as const;

export const AGENCIA_VACIA: Agencia = {
  nombre_comercial: null, lema: null, razon_social: null, identificador_fiscal: null, email: null, telefonos: null,
  web: null, direccion: null, logo: null, logo_oscuro: null, color_marca: null, color_acento: null, firmante_nombre: null, firmante_cargo: null,
  validez_dias: 30, nota_confidencialidad: null,
};

// Marca Eje Operativo (marca/DESIGN-eje-operativo-light.md): azul marino y cobalto.
export const COLOR_MARCA_DEFECTO = "#0f2942";
export const COLOR_ACENTO_DEFECTO = "#1d63dc";

/** Colores efectivos del documento. Sin acento propio: el primario si la agencia lo eligió (así un
 *  color de marca único sigue viéndose igual), o el cobalto por defecto. */
export function coloresDocumento(a: Pick<Agencia, "color_marca" | "color_acento">) {
  return {
    marca: a.color_marca || COLOR_MARCA_DEFECTO,
    acento: a.color_acento || a.color_marca || COLOR_ACENTO_DEFECTO,
  };
}

// ── País e impuesto, a partir de la moneda ───────────────────────────────────
type Pais = "CL" | "PE" | "CO" | "MX" | "AR" | "ES" | null;
const PAIS_MONEDA: Record<string, Pais> = { CLP: "CL", PEN: "PE", COP: "CO", MXN: "MX", ARS: "AR", EUR: "ES" };
export const paisDe = (moneda: string | null | undefined): Pais => PAIS_MONEDA[(moneda ?? "").toUpperCase()] ?? null;

/** Impuesto al consumo que se suma al precio neto. Tasa 0 = no se desglosa (p. ej. USD, sin país definido). */
export function impuestoDe(moneda: string | null | undefined): { nombre: string; tasa: number } {
  switch (paisDe(moneda)) {
    case "CL": return { nombre: "IVA", tasa: 0.19 };
    case "PE": return { nombre: "IGV", tasa: 0.18 };
    case "CO": return { nombre: "IVA", tasa: 0.19 };
    case "MX": return { nombre: "IVA", tasa: 0.16 };
    case "AR": return { nombre: "IVA", tasa: 0.21 };
    case "ES": return { nombre: "IVA", tasa: 0.21 };
    default: return { nombre: "", tasa: 0 };
  }
}

// ── Cumplimiento regulatorio por país ────────────────────────────────────────
type Norma = { norma: string; detalle: string };
const CUMPLIMIENTO: Record<Exclude<Pais, null>, { es: Norma[]; en: Norma[] }> = {
  CL: {
    es: [
      { norma: "Ley 19.628 sobre protección de la vida privada", detalle: "consentimiento explícito, finalidad declarada y derecho de supresión de los datos personales." },
      { norma: "Ley 19.799 sobre documentos y firma electrónica", detalle: "validez de aceptaciones y firmas digitales." },
      { norma: "Normativa del SII", detalle: "emisión, recepción y conservación de documentos tributarios electrónicos (DTE)." },
    ],
    en: [],
  },
  PE: {
    es: [
      { norma: "Ley 29733 de Protección de Datos Personales y su reglamento", detalle: "consentimiento informado, finalidad y derechos de acceso, rectificación, cancelación y oposición (ARCO)." },
      { norma: "Ley 27269 de Firmas y Certificados Digitales", detalle: "validez de aceptaciones y firmas electrónicas." },
      { norma: "Normativa de la SUNAT", detalle: "emisión y conservación de comprobantes de pago electrónicos (CPE)." },
    ],
    en: [],
  },
  CO: {
    es: [
      { norma: "Ley 1581 de 2012 (Habeas Data)", detalle: "autorización previa, finalidad y derechos del titular de los datos." },
      { norma: "Ley 527 de 1999", detalle: "validez de mensajes de datos, comercio electrónico y firmas digitales." },
      { norma: "Normativa de la DIAN", detalle: "facturación electrónica de venta." },
    ],
    en: [],
  },
  MX: {
    es: [
      { norma: "Ley Federal de Protección de Datos Personales en Posesión de los Particulares", detalle: "aviso de privacidad, consentimiento y derechos ARCO." },
      { norma: "Código de Comercio (firma electrónica)", detalle: "validez de mensajes de datos y firmas electrónicas." },
      { norma: "Normativa del SAT", detalle: "emisión de comprobantes fiscales digitales (CFDI)." },
    ],
    en: [],
  },
  AR: {
    es: [
      { norma: "Ley 25.326 de Protección de los Datos Personales", detalle: "consentimiento, finalidad y derechos de acceso, rectificación y supresión." },
      { norma: "Ley 25.506 de Firma Digital", detalle: "validez de documentos y firmas digitales y electrónicas." },
      { norma: "Normativa de ARCA (ex AFIP)", detalle: "facturación electrónica." },
    ],
    en: [],
  },
  ES: {
    es: [
      { norma: "RGPD y LOPDGDD", detalle: "base jurídica, información al interesado y derechos sobre sus datos personales." },
      { norma: "Reglamento eIDAS", detalle: "validez de firmas y documentos electrónicos." },
      { norma: "Normativa de la AEAT", detalle: "facturación y conservación de facturas." },
    ],
    en: [],
  },
};
// Traducciones al inglés (se mantienen los nombres oficiales de las normas).
CUMPLIMIENTO.CL.en = [
  { norma: "Ley 19.628 on the protection of private life", detalle: "explicit consent, stated purpose and the right to erasure of personal data." },
  { norma: "Ley 19.799 on electronic documents and signatures", detalle: "validity of electronic acceptances and digital signatures." },
  { norma: "SII regulations", detalle: "issuing, receiving and keeping electronic tax documents (DTE)." },
];
CUMPLIMIENTO.PE.en = [
  { norma: "Ley 29733 (Personal Data Protection) and its regulations", detalle: "informed consent, purpose, and access, rectification, cancellation and objection rights." },
  { norma: "Ley 27269 on Digital Signatures and Certificates", detalle: "validity of electronic acceptances and signatures." },
  { norma: "SUNAT regulations", detalle: "issuing and keeping electronic payment receipts (CPE)." },
];
CUMPLIMIENTO.CO.en = [
  { norma: "Ley 1581 de 2012 (Habeas Data)", detalle: "prior authorization, purpose and data subject rights." },
  { norma: "Ley 527 de 1999", detalle: "validity of data messages, e-commerce and digital signatures." },
  { norma: "DIAN regulations", detalle: "electronic sales invoicing." },
];
CUMPLIMIENTO.MX.en = [
  { norma: "Federal Law on the Protection of Personal Data Held by Private Parties", detalle: "privacy notice, consent and ARCO rights." },
  { norma: "Commercial Code (electronic signature)", detalle: "validity of data messages and electronic signatures." },
  { norma: "SAT regulations", detalle: "digital tax receipts (CFDI)." },
];
CUMPLIMIENTO.AR.en = [
  { norma: "Ley 25.326 (Personal Data Protection)", detalle: "consent, purpose and access, rectification and deletion rights." },
  { norma: "Ley 25.506 (Digital Signature)", detalle: "validity of digital and electronic documents and signatures." },
  { norma: "ARCA (formerly AFIP) regulations", detalle: "electronic invoicing." },
];
CUMPLIMIENTO.ES.en = [
  { norma: "GDPR and LOPDGDD", detalle: "legal basis, information to the data subject and personal data rights." },
  { norma: "eIDAS Regulation", detalle: "validity of electronic signatures and documents." },
  { norma: "AEAT regulations", detalle: "invoicing and invoice retention." },
];

/** Normas aplicables (país por la moneda) + accesibilidad WCAG 2.1 AA, que aplica a todos. */
export function normasCumplimiento(moneda: string | null | undefined, idioma: "es" | "en"): Norma[] {
  const pais = paisDe(moneda);
  const wcag: Norma =
    idioma === "en"
      ? { norma: "WCAG 2.1 AA", detalle: "contrast, keyboard navigation, visible focus and accessible forms." }
      : { norma: "WCAG 2.1 AA", detalle: "contraste, navegación por teclado, foco visible y formularios accesibles." };
  const generica: Norma =
    idioma === "en"
      ? { norma: "Local data protection regulations", detalle: "consent, stated purpose and data subject rights." }
      : { norma: "Normativa local de protección de datos", detalle: "consentimiento, finalidad declarada y derechos del titular." };
  return [...(pais ? CUMPLIMIENTO[pais][idioma] : [generica]), wcag];
}

// ── Tabla de inversión agrupada por bloques ──────────────────────────────────
export interface ItemInversion {
  bloque: string;
  concepto: string;
  detalle?: string | null;
  monto: number;
}

const esc = (v: string | undefined | null) => (v ?? "").replace(/\s+/g, " ").replace(/([|*_`#\\])/g, "\\$1").trim();

/**
 * Markdown de la inversión: una tabla Concepto · Detalle · Monto (moneda en la cabecera) con un
 * subtotal por bloque, y un resumen con subtotal, descuento, neto, impuesto del país y total.
 */
export function inversionMarkdown(items: ItemInversion[], moneda: string, descuentoPct: number, idioma: "es" | "en"): string {
  const t =
    idioma === "en"
      ? { concepto: "Item", detalle: "Includes", monto: "Amount", subtotalBloque: "Subtotal", subtotal: "Subtotal", descuento: "Discount", neto: "Net", total: "Total", nota: "Amounts in" }
      : { concepto: "Concepto", detalle: "Detalle", monto: "Monto", subtotalBloque: "Subtotal", subtotal: "Subtotal", descuento: "Descuento", neto: "Neto", total: "Total", nota: "Montos en" };
  const $ = (n: number) => importe(n, moneda).replace(`${moneda} `, "");
  const bloques = [...new Set(items.map((i) => i.bloque))];
  const filas: string[] = [`| ${t.concepto} | ${t.detalle} | ${t.monto} (${moneda}) |`, "|---|---|---:|"];
  for (const b of bloques) {
    const del = items.filter((i) => i.bloque === b);
    if (bloques.length > 1) filas.push(`| **${esc(b)}** | | |`);
    for (const i of del) filas.push(`| ${esc(i.concepto)} | ${esc(i.detalle)} | ${$(i.monto)} |`);
    if (bloques.length > 1) filas.push(`| _${t.subtotalBloque} ${esc(b)}_ | | _${$(del.reduce((s, i) => s + i.monto, 0))}_ |`);
  }

  const subtotal = items.reduce((s, i) => s + i.monto, 0);
  const pct = Math.min(100, Math.max(0, descuentoPct || 0));
  const descuento = Math.round(subtotal * pct) / 100;
  const neto = subtotal - descuento;
  const imp = impuestoDe(moneda);
  const impuesto = Math.round(neto * imp.tasa * 100) / 100;
  const resumen = [
    "| | |",
    "|---|---:|",
    `| ${t.subtotal} | ${$(subtotal)} |`,
    ...(pct > 0 ? [`| ${t.descuento} (${pct}%) | −${$(descuento)} |`] : []),
    `| **${t.neto}** | **${$(neto)}** |`,
    ...(imp.tasa ? [`| ${imp.nombre} ${Math.round(imp.tasa * 100)}% | ${$(impuesto)} |`] : []),
    `| **${t.total} (${moneda})** | **${$(neto + impuesto)}** |`,
  ];
  return `${filas.join("\n")}\n\n${resumen.join("\n")}`;
}

// ── Suscripción mensual HablaHora ────────────────────────────────────────────
/** Valores del consultor que reemplazan a los del catálogo (p. ej. una cuota negociada). */
export interface AjusteSuscripcion {
  cuota?: number;
  excedente?: number;
  conversaciones?: number;
}

const NOMBRE_CANAL: Record<"es" | "en", Record<CanalId, string>> = {
  es: { web: "chat web", whatsapp: "WhatsApp", instagram: "Instagram", messenger: "Messenger", calendar: "Google Calendar" },
  en: { web: "web chat", whatsapp: "WhatsApp", instagram: "Instagram", messenger: "Messenger", calendar: "Google Calendar" },
};

/**
 * Cuerpo Markdown de la suscripción mensual (sin título): tabla Concepto · Detalle · Monto con la cuota neta,
 * el impuesto y el total mensual, más viñetas con lo que incluye el plan. Los montos salen del catálogo
 * (`precioEn`), salvo los que el consultor haya editado (`ajuste`). Devuelve '' si la moneda no soporta HablaHora
 * y no hay una cuota editada que mostrar.
 */
export function suscripcionMarkdown(plan: PlanId, moneda: string, idioma: "es" | "en", ajuste?: AjusteSuscripcion): string {
  const p = PLANES[plan];
  const cat = precioEn(plan, moneda);
  const cuota = ajuste?.cuota ?? cat?.cuota;
  const excedente = ajuste?.excedente ?? cat?.excedente;
  if (!p || cuota === undefined || excedente === undefined) return "";
  const m = (moneda ?? "").toUpperCase();
  const conversaciones = ajuste?.conversaciones ?? p.conversaciones;
  const en = idioma === "en";
  const $ = (n: number) => importe(n, m).replace(`${m} `, "");
  const imp = impuestoDe(m);
  const impuesto = Math.round(cuota * imp.tasa * 100) / 100;
  const total = cuota + impuesto;
  const canales = canalesOfrecidos(plan).map((c) => NOMBRE_CANAL[idioma][c]).join(", ");
  const num = (n: number) => n.toLocaleString(en ? "en-US" : "es");

  const tabla = [
    `| ${en ? "Item" : "Concepto"} | ${en ? "Includes" : "Detalle"} | ${en ? "Amount" : "Monto"} (${m}) |`,
    "|---|---|---:|",
    `| ${en ? "HablaHora customer assistant" : "Asistente de atención HablaHora"}: plan ${p.nombre} | ${en ? "Monthly subscription, net" : "Suscripción mensual, neta"} | ${$(cuota)} |`,
  ].join("\n");
  const resumen = [
    "| | |",
    "|---|---:|",
    ...(imp.tasa ? [`| ${imp.nombre} ${Math.round(imp.tasa * 100)}% | ${$(impuesto)} |`] : []),
    `| **${en ? "Monthly total" : "Total mensual"} (${m})** | **${$(total)}** |`,
  ].join("\n");
  const viñetas = [
    en ? `- **Conversations included:** ${num(conversaciones)} per month.` : `- **Conversaciones incluidas:** ${num(conversaciones)} por mes.`,
    en ? `- **Extra conversations:** ${m} ${$(excedente)} each (net).` : `- **Conversación adicional:** ${m} ${$(excedente)} cada una (neto).`,
    en ? `- **Channels included:** ${canales}.` : `- **Canales incluidos:** ${canales}.`,
    en
      ? `- **Sites and professionals:** up to ${p.sitios} site${p.sitios === 1 ? "" : "s"} and ${p.profesionales} professionals.`
      : `- **Sitios y profesionales:** hasta ${p.sitios} sitio${p.sitios === 1 ? "" : "s"} y ${p.profesionales} profesionales.`,
    ...(p.modulos ? [en ? "- **Industry modules:** included (orders, vehicle inventory)." : "- **Módulos de rubro:** incluidos (pedidos, inventario de vehículos)."] : []),
    ...(canalesOfrecidos(plan).includes("whatsapp")
      ? [
          en
            ? "- WhatsApp messages outside the 24-hour window (templates) are billed by Meta directly to the business; they are not part of the fee."
            : "- Los mensajes de WhatsApp fuera de la ventana de 24 h (plantillas) los factura Meta directamente al negocio; no forman parte de la cuota.",
        ]
      : []),
  ].join("\n");
  return `${tabla}\n\n${resumen}\n\n${viñetas}`;
}

/** Bloque completo con título "Suscripción mensual" (### ) o '' si la moneda no soporta HablaHora. */
export function suscripcionBloque(plan: PlanId, moneda: string, idioma: "es" | "en", ajuste?: AjusteSuscripcion): string {
  const cuerpo = suscripcionMarkdown(plan, moneda, idioma, ajuste);
  return cuerpo ? `### ${idioma === "en" ? "Monthly subscription" : "Suscripción mensual"}\n\n${cuerpo}` : "";
}

/** Tabla de nivel de servicio (SLA), igual en las dos propuestas. */
export function slaMarkdown(idioma: "es" | "en"): string {
  return idioma === "en"
    ? [
        "| Indicator | Commitment |", "|---|---|",
        "| Recommended hosting availability | 99.5% monthly |",
        "| Critical incidents (service down) | Response within 4 business hours |",
        "| Minor incidents | Resolution within 1 to 3 business days |",
        "| Post-launch warranty | 30 days of bug fixes at no cost |",
        "| Ongoing maintenance | Optional, with a monthly hours package |",
      ].join("\n")
    : [
        "| Indicador | Compromiso |", "|---|---|",
        "| Disponibilidad del hosting recomendado | 99,5% mensual |",
        "| Incidencias críticas (servicio caído) | Atención en menos de 4 horas hábiles |",
        "| Incidencias menores | Resolución en 1 a 3 días hábiles |",
        "| Garantía post-lanzamiento | 30 días de corrección de errores sin costo |",
        "| Mantenimiento evolutivo | Opcional, con bolsa de horas mensual |",
      ].join("\n");
}

/** Totales numéricos (para mostrarlos fuera del Markdown, p. ej. en el email). */
export function totalesInversion(subtotal: number, descuentoPct: number, moneda: string) {
  const descuento = Math.round(subtotal * Math.min(100, Math.max(0, descuentoPct || 0))) / 100;
  const neto = subtotal - descuento;
  const imp = impuestoDe(moneda);
  const impuesto = Math.round(neto * imp.tasa * 100) / 100;
  return { subtotal, descuento, neto, impuesto, total: neto + impuesto, impuestoNombre: imp.nombre, tasa: imp.tasa };
}

// ── Membrete y firma en texto (para exportar .md o copiar) ───────────────────
export interface DestinatarioTexto {
  empresa: string;
  razon_social?: string | null;
  contacto?: string | null;
  email?: string | null;
  telefono?: string | null;
}

/** Encabezado + cuerpo + firma: el documento completo en Markdown (el visor los pinta como componentes). */
export function documentoCompletoMd(cuerpo: string, a: Agencia, para: DestinatarioTexto, fecha: Date, numero: string, idioma: "es" | "en"): string {
  const t =
    idioma === "en"
      ? { de: "From", para: "Prepared for", fecha: "Date", validez: "Valid until", numero: "No.", cliente: "For the client", agencia: "For the agency", nombre: "Name", cargo: "Title", firma: "Signature", conf: "Confidential document. Its content may not be reproduced without express authorization." }
      : { de: "De", para: "Preparada para", fecha: "Fecha", validez: "Válida hasta", numero: "Nº", cliente: "Por el cliente", agencia: "Por la agencia", nombre: "Nombre", cargo: "Cargo", firma: "Firma", conf: "Documento confidencial. Su contenido no debe reproducirse sin autorización expresa." };
  const f = (d: Date) => d.toLocaleDateString(idioma === "en" ? "en-US" : "es", { day: "numeric", month: "long", year: "numeric" });
  const validez = new Date(fecha.getTime() + (a.validez_dias || 30) * 86_400_000);
  const agencia = [a.nombre_comercial, a.identificador_fiscal, a.email, a.telefonos, a.web].filter(Boolean).map(esc).join(" · ");
  const destino = [para.razon_social && para.razon_social !== para.empresa ? `${para.empresa} (${para.razon_social})` : para.empresa, para.contacto, para.email, para.telefono]
    .filter(Boolean)
    .map((x) => esc(x as string))
    .join(" · ");
  const cabecera = [
    ...(agencia ? [`**${t.de}:** ${agencia}`] : []),
    `**${t.para}:** ${destino}`,
    `**${t.numero}** ${esc(numero)} · **${t.fecha}:** ${f(fecha)} · **${t.validez}:** ${f(validez)}`,
    "---",
  ].join("\n\n");
  const firma = [
    "---",
    `| | ${t.cliente} | ${t.agencia} |`,
    "|---|---|---|",
    `| ${t.nombre} | ${esc(para.contacto) || ""} | ${esc(a.firmante_nombre) || ""} |`,
    `| ${t.cargo} | | ${esc(a.firmante_cargo) || ""} |`,
    `| ${t.firma} | | |`,
    `| ${t.fecha} | | |`,
    "",
    `_${esc(a.nota_confidencialidad) || t.conf}_`,
  ].join("\n");
  return `${cabecera}\n\n${cuerpo.trim()}\n\n${firma}\n`;
}
