// Generador de los 5 documentos del Panel de Consultor a partir del survey + config del nicho.
// Son plantillas deterministas (sin LLM): se regeneran en vivo al editar precio, condiciones o notas.
// Este archivo: plantillas en español y utilidades compartidas. Inglés: documentos_en.ts. Entrada: generar.ts.
import { leyDatos } from "./config";
import { canalesOfrecidos, PLANES, precioEn, type PlanId } from "../hablahora/planes";
import { inversionMarkdown, normasCumplimiento, slaMarkdown, suscripcionBloque, type AjusteSuscripcion, type ItemInversion } from "../propuestas/comun";
import { formatoMoneda, subtotal, total } from "./precios";
import type { ColumnaDocumento, ConfigDiagnostico, DatosCliente, PrecioDetalle, RespuestasSurvey } from "./tipos";

export interface ContextoDocumento {
  /** Config, respuestas y desglose ya traducidos al idioma del documento (ver localizar.ts). */
  config: ConfigDiagnostico;
  nicho: string | null;
  cliente: DatosCliente;
  respuestas: RespuestasSurvey;
  detalle: PrecioDetalle;
  condiciones: string;
  notas: string;
  fecha: Date;
}

// ---------- utilidades ----------
/** Escapa lo que el cliente escribió para que no rompa tablas ni formato. */
export const e = (v: string | undefined | null) => (v ?? "").replace(/\s+/g, " ").replace(/([|*_`#\\])/g, "\\$1").trim();
export const o = (v: string | undefined | null, defecto = "Por definir") => e(v) || defecto;
export const lista = (items: string[] | undefined, vacio = "_Ninguno seleccionado._") =>
  items?.length ? items.map((i) => `- ${e(i)}`).join("\n") : vacio;
export const fechaLarga = (d: Date, locale = "es") => d.toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" });
export const sumarDias = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000);

export function datosBase(c: ContextoDocumento) {
  const r = c.respuestas;
  const empresa = o(r.negocio.nombre_negocio, "su empresa");
  const moneda = c.config.branding.moneda;
  const $ = (n: number) => formatoMoneda(n, moneda);
  const f = r.funcionalidades;
  const ley = leyDatos(c.config);
  return { r, empresa, moneda, $, f, ley, web: r.solicita_web, auto: r.solicita_automatizacion };
}

export function tablaInversion(
  c: ContextoDocumento,
  et = { concepto: "Concepto", inversion: "Inversión", subtotal: "Subtotal", descuento: "Descuento", total: "Total" },
): string {
  const { $ } = datosBase(c);
  const filas = c.detalle.lineas.map((l) => `| ${e(l.concepto)} | ${$(l.monto)} |`);
  const pct = c.detalle.descuento_pct;
  return [
    `| ${et.concepto} | ${et.inversion} |`,
    "|---|---:|",
    ...filas,
    `| **${et.subtotal}** | **${$(subtotal(c.detalle))}** |`,
    ...(pct > 0 ? [`| ${et.descuento} (${pct}%) | −${$(subtotal(c.detalle) - total(c.detalle))} |`] : []),
    `| **${et.total}** | **${$(total(c.detalle))}** |`,
  ].join("\n");
}

// ---------- 1. Propuesta comercial ----------
// El membrete (agencia, destinatario, fecha, validez) y la firma NO van aquí: los pinta
// components/propuestas/Membrete.tsx alrededor del documento (y se añaden como texto al exportar .md).

/** Bloques de la tabla de inversión según la categoría de cada línea del motor de precios. */
const BLOQUES = {
  es: { web: "Sitio web", ia: "Inteligencia artificial", automatizacion: "Automatización operativa", asistente: "Asistente de atención HablaHora", otro: "Otros" },
  en: { web: "Website", ia: "Artificial intelligence", automatizacion: "Operational automation", asistente: "HablaHora customer assistant", otro: "Other" },
};
const DETALLE_BASE = {
  es: {
    "web-core": "Páginas principales, formulario de contacto, WhatsApp, SEO local y hosting con HTTPS",
    "auto-base": "Levantamiento de procesos, configuración de la plataforma de automatización y alertas",
  },
  en: {
    "web-core": "Core pages, contact form, WhatsApp, local SEO and HTTPS hosting",
    "auto-base": "Process mapping, automation platform setup and alerts",
  },
} as Record<"es" | "en", Record<string, string>>;

/** Líneas del motor de precios → filas de la tabla (con el detalle de cada ítem desde la config del nicho). */
export function itemsInversion(c: ContextoDocumento, idioma: "es" | "en"): ItemInversion[] {
  const f = c.config.paso_5_funcionalidades;
  const desc = new Map<string, string>();
  for (const it of [...f.addons_web, ...f.modulos_ia, ...c.config.paso_6_automatizacion.procesos_operativos]) {
    if (it.descripcion) desc.set(it.nombre, it.descripcion);
  }
  return c.detalle.lineas.map((l) => ({
    bloque: BLOQUES[idioma][l.categoria],
    concepto: l.concepto,
    detalle: DETALLE_BASE[idioma][l.id] ?? desc.get(l.concepto) ?? null,
    monto: l.monto,
  }));
}

/**
 * Suscripción mensual HablaHora del documento, o null si no hay asistente. El plan viene de `cuota_mensual.plan`
 * (o de la respuesta de la encuesta) y los montos del catálogo; si el consultor editó la cuota en el desglose
 * (difiere del catálogo), se respetan sus valores guardados.
 */
export function suscripcionDe(c: ContextoDocumento): { plan: PlanId; moneda: string; ajuste?: AjusteSuscripcion } | null {
  const cm = c.detalle.cuota_mensual;
  const a = c.respuestas.asistente;
  const plan = cm?.plan ?? (a?.modalidad === "hablahora" ? a.plan : undefined);
  if (!plan || !PLANES[plan]) return null;
  const moneda = c.config.branding.moneda;
  const cat = precioEn(plan, moneda);
  const editada = !!cm && (!cat || cm.cuota !== cat.cuota);
  return {
    plan, moneda,
    ...(editada ? { ajuste: { cuota: cm.cuota, excedente: cm.excedente_por_conversacion, conversaciones: cm.conversaciones_incluidas } } : {}),
  };
}

/** Bloque "Suscripción mensual" para la propuesta ('' sin asistente o si la moneda no lo soporta). */
export function bloqueSuscripcion(c: ContextoDocumento, idioma: "es" | "en"): string {
  const s = c.detalle.cuota_mensual ? suscripcionDe(c) : null;
  return s ? suscripcionBloque(s.plan, s.moneda, idioma, s.ajuste) : "";
}

/** Texto de los documentos internos sobre HablaHora: plan elegido y requisitos de alta. null = no aplica. */
export function notasAsistente(c: ContextoDocumento, idioma: "es" | "en"): { resumen: string; tareas: string[] } | null {
  const s = suscripcionDe(c);
  if (!s) return null;
  const p = PLANES[s.plan];
  const canales = canalesOfrecidos(s.plan);
  const wa = canales.includes("whatsapp");
  const en = idioma === "en";
  const resumen = en
    ? `HablaHora customer assistant, ${p.nombre} plan (${p.conversaciones} conversations per month, ${p.sitios} site(s), ${p.profesionales} professionals).`
    : `Asistente de atención HablaHora, plan ${p.nombre} (${p.conversaciones} conversaciones por mes, ${p.sitios} sitio(s), ${p.profesionales} profesionales).`;
  const tareas = en
    ? [
        `- [ ] Set up HablaHora (${p.nombre} plan): business profile, services, professionals, schedules and knowledge sources.`,
        ...(wa
          ? [
              "- [ ] WhatsApp onboarding: Meta business verification of the company, a dedicated WhatsApp number, a payment method in the client's Meta account and approval of message templates.",
              "- [ ] Remind the client that template messages outside the 24-hour window are billed by Meta directly to them.",
            ]
          : []),
        "- [ ] Start the monthly subscription (billed monthly in advance) when the assistant goes live.",
      ]
    : [
        `- [ ] Configurar HablaHora (plan ${p.nombre}): perfil del negocio, servicios, profesionales, horarios y fuentes de conocimiento.`,
        ...(wa
          ? [
              "- [ ] Alta de WhatsApp: verificación de la empresa en Meta, número de WhatsApp dedicado, medio de pago en la cuenta de Meta del cliente y aprobación de plantillas de mensajes.",
              "- [ ] Recordar al cliente que los mensajes por plantilla fuera de la ventana de 24 h los factura Meta directamente a él.",
            ]
          : []),
        "- [ ] Iniciar la suscripción mensual (por mes anticipado) al poner el asistente en marcha.",
      ];
  return { resumen, tareas };
}

/** Plan en 3 sprints, SLA y exclusiones: comunes a las dos versiones de la propuesta. */
function bloquesContrato(web: boolean, auto: boolean) {
  return {
    sprints: [
      "| Sprint | Entregables | Duración |",
      "|---|---|---|",
      `| Sprint 1 | Levantamiento, ${web ? "arquitectura de contenidos, diseño visual" : "mapa de procesos actuales"} y configuración de la infraestructura | 1-2 semanas |`,
      `| Sprint 2 | ${[web && "Desarrollo del sitio y sus funcionalidades", auto && "configuración de las automatizaciones"].filter(Boolean).join(" y ") || "Construcción de los componentes acordados"}, integraciones | 2 semanas |`,
      "| Sprint 3 | Pruebas de calidad y accesibilidad, capacitación del equipo y puesta en producción | 1-2 semanas |",
    ].join("\n"),
    sla: slaMarkdown("es"),
  };
}

function propuesta(c: ContextoDocumento): string {
  const susc = bloqueSuscripcion(c, "es");
  const { r, empresa, moneda, f, web, auto } = datosBase(c);
  const ctr = bloquesContrato(web, auto);
  const p = r.presencia;
  const procesos = r.procesos_operativos ?? [];

  const situacion = [
    `- ${empresa}${c.nicho ? `, en el sector de ${e(c.nicho)},` : ""} busca ${web && auto ? "fortalecer su presencia digital y ordenar su operación" : web ? "una presencia digital que convierta búsquedas en clientes" : "ordenar y automatizar su operación"}${r.negocio.publico_objetivo.length ? `, con foco en ${r.negocio.publico_objetivo.map(e).join(", ")}` : ""}.`,
    ...(web && p && !p.tiene_dominio ? ["- No cuenta con dominio propio: su identidad digital y su correo dependen de terceros, lo que resta confianza."] : []),
    ...(web && f?.addons_web?.some((a) => /agend|reserv|cita/i.test(a)) ? ["- La captación de citas depende hoy de llamadas o mensajes, con pérdida de demanda fuera del horario de atención."] : []),
    ...(auto && procesos.length ? [`- Hay ${procesos.length} proceso${procesos.length === 1 ? "" : "s"} administrativo${procesos.length === 1 ? "" : "s"} que hoy se ${procesos.length === 1 ? "hace" : "hacen"} a mano, con riesgo de errores y sobrecarga del equipo.`] : []),
  ];

  const alcance: string[] = [];
  if (web) {
    alcance.push(
      "### 3.1 Sitio web",
      "Sitio profesional y responsive, con SEO local, formulario de contacto con consentimiento de datos, botón de WhatsApp y analítica de conversión.",
      ...(r.especialidades?.length ? [`**${o(c.config.paso_4_especialidades.titulo_paso)}:**`, lista(r.especialidades)] : []),
      ...(f?.addons_web?.length ? ["**Funcionalidades:**", lista(f.addons_web)] : []),
      ...(f?.modulos_ia?.length ? ["**Inteligencia artificial:**", lista(f.modulos_ia)] : []),
      ...(f?.pasarelas_pago?.length ? ["**Medios de pago:**", lista(f.pasarelas_pago)] : []),
    );
  }
  if (auto) alcance.push(`### ${web ? "3.2" : "3.1"} Automatización operativa`, "Flujos automatizados con alertas al equipo y registro de cada ejecución.", lista(procesos, "- Proceso a definir en el levantamiento inicial."));

  return [
    "## 1. Resumen ejecutivo",
    `Proponemos un programa para que ${empresa} ${web && auto ? "capte más clientes desde internet y libere horas de trabajo administrativo" : web ? "capte más clientes desde internet, con una experiencia digital profesional y medible" : "libere horas de trabajo administrativo y reduzca errores operativos"}, en ${web && auto ? "unas 4 a 6 semanas" : "unas 4 a 5 semanas"}, con resultados medibles desde el lanzamiento.`,
    "## 2. Situación actual",
    situacion.join("\n"),
    "## 3. Alcance",
    alcance.join("\n\n"),
    "\\pagebreak",
    "## 4. Inversión",
    inversionMarkdown(itemsInversion(c, "es"), moneda, c.detalle.descuento_pct, "es"),
    `> Valores netos en ${moneda}; el impuesto se agrega según la legislación vigente. Precios válidos durante la vigencia de esta propuesta.`,
    ...(susc ? [susc] : []),
    "## 5. Condiciones de pago",
    `- ${o(c.condiciones)}${susc ? "\n- La cuota mensual de HablaHora no forma parte de los hitos de pago de la implementación: se factura por mes anticipado y comienza al poner el asistente en marcha." : ""}\n- Facturación electrónica según la normativa local.`,
    "## 6. Cumplimiento regulatorio y accesibilidad",
    normasCumplimiento(moneda, "es").map((n) => `- **${n.norma}:** ${n.detalle}`).join("\n"),
    "## 7. Plan de trabajo",
    ctr.sprints,
    "## 8. Nivel de servicio (SLA)",
    ctr.sla,
    "## 9. Supuestos y exclusiones",
    [
      `- ${empresa} entrega contenidos, imágenes y accesos (dominio, redes, herramientas) durante el Sprint 1.`,
      "- No incluye inversión en publicidad, producción fotográfica o de video, ni licencias o comisiones de terceros.",
      "- Los cambios de alcance tras la aprobación del diseño se gestionan como adenda valorizada.",
    ].join("\n"),
    "## 10. Próximos pasos",
    "> 1. Revisión de esta propuesta y resolución de dudas en una llamada de 30 minutos.\n> 2. Firma de la propuesta y pago del primer hito.\n> 3. Reunión de inicio del Sprint 1.",
  ].join("\n\n") + "\n";
}

// ---------- 2. PRD ----------
function prd(c: ContextoDocumento): string {
  const { r, empresa, f, web, auto } = datosBase(c);
  const p = r.presencia;
  let n = 0;
  const rf = (t: string) => `| RF-${String(++n).padStart(2, "0")} | ${t} |`;
  const reqs: string[] = [];
  if (web) {
    reqs.push(
      rf("Sitio responsive con páginas de inicio, servicios, sobre nosotros y contacto."),
      rf("Formulario de contacto que notifica al equipo comercial y registra el lead."),
      ...(r.especialidades ?? []).map((s) => rf(`Sección o página dedicada a: ${e(s)}.`)),
      ...(f?.addons_web ?? []).map((a) => rf(`Add-on: ${e(a)}.`)),
      ...(f?.modulos_ia ?? []).map((m) => rf(`Módulo IA: ${e(m)}.`)),
      ...(f?.pasarelas_pago?.length ? [rf(`Cobro en línea con: ${f.pasarelas_pago.map(e).join(", ")}.`)] : []),
    );
  }
  if (auto) {
    reqs.push(...(r.procesos_operativos ?? []).map((x) => rf(`Automatizar: ${e(x)}.`)));
    reqs.push(rf("Registro de cada ejecución automática y alerta al equipo cuando un flujo falla."));
  }

  const asis = notasAsistente(c, "es");
  if (asis) reqs.push(rf(`${asis.resumen} Reservas por chat conectadas a los servicios y horarios del negocio.`));

  return `# PRD: ${empresa}

> Documento de requerimientos de producto generado a partir del diagnóstico del cliente.

## 1. Contexto del negocio

| Campo | Valor |
|---|---|
| Negocio | ${empresa} |
| Razón social | ${o(r.negocio.razon_social)} |
| Dirección | ${o(r.negocio.direccion)} |
| Horario de atención | ${o(r.negocio.horario)} |
| Sector | ${o(c.nicho)} |
| Contacto | ${o(c.cliente.nombre)} · ${o(c.cliente.email)} · ${o(c.cliente.telefono)} |

## 2. Objetivos

${[web && "- Captar más clientes calificados mediante un sitio web profesional y orientado a conversión.", auto && "- Reducir horas de trabajo manual y errores en los procesos operativos críticos."].filter(Boolean).join("\n")}
- Medir resultados con indicadores claros desde el primer mes.

## 3. Usuarios y público objetivo

${lista(r.negocio.publico_objetivo, "- Por definir en el levantamiento.")}

## 4. Alcance funcional

| ID | Requerimiento |
|---|---|
${reqs.join("\n") || "| RF-01 | Por definir |"}

## 5. Requerimientos no funcionales

- **Rendimiento:** LCP < 2,5 s en móvil (Core Web Vitals en verde).
- **Accesibilidad:** WCAG 2.1 nivel AA.
- **Seguridad y privacidad:** HTTPS, consentimiento explícito en formularios, datos tratados según: ${e(c.config.branding.aviso_legal_pie)}
- **Disponibilidad:** 99,5% mensual.${web && p ? `\n- **Dominio:** ${p.tiene_dominio ? `usar el dominio existente ${o(p.dominio)}` : "registrar un dominio nuevo"}.` : ""}

## 6. Métricas de éxito

- Leads o contactos por mes desde el sitio y tasa de conversión del formulario.
- Horas manuales ahorradas por proceso automatizado.
- Tiempo de primera respuesta a un cliente nuevo.

## 7. Supuestos y pendientes

- El cliente entrega textos base, logo y accesos a sus herramientas en el Sprint 1.${asis ? `\n- Requisitos de alta del asistente: ${asis.tareas.slice(1).map((t) => t.replace(/^- \[ \] /, "")).join(" ")}` : ""}${c.notas.trim() ? `\n\n**Notas del consultor:**\n\n${c.notas.trim().split("\n").map((l) => `> ${e(l)}`).join("\n")}` : ""}
`;
}

// ---------- 3. TRD ----------
function trd(c: ContextoDocumento): string {
  const { r, empresa, f, ley, web, auto } = datosBase(c);
  const integraciones: string[] = [];
  if (web) {
    integraciones.push("| Formulario web → Webhook n8n | Alta de lead y notificación al equipo | Webhook HTTPS (JSON) |");
    (f?.pasarelas_pago ?? []).forEach((pp) => integraciones.push(`| ${e(pp)} | Cobro en línea | API / SDK oficial + webhook de confirmación |`));
    (f?.modulos_ia ?? []).forEach((m) => integraciones.push(`| ${e(m)} | Módulo IA | LLM vía API + n8n |`));
    if ((f?.modulos_ia ?? []).some((m) => /whatsapp/i.test(m)) || (f?.addons_web ?? []).some((m) => /whatsapp/i.test(m))) {
      integraciones.push("| WhatsApp Business Platform | Mensajería con clientes | Cloud API de Meta (plantillas aprobadas) |");
    }
  }
  if (auto) (r.procesos_operativos ?? []).forEach((x) => integraciones.push(`| ${e(x)} | Automatización operativa | Flujo n8n + API del sistema origen |`));

  return `# TRD: ${empresa}

> Documento de requerimientos técnicos. Arquitectura propuesta para el alcance aprobado.

## 1. Arquitectura general

\`\`\`
${web ? "[Visitante] → [Sitio web (HTML + Tailwind, CDN)] → [Webhook n8n]" : "[Sistemas del cliente]  → [Webhook / cron n8n]"}
                                              ↓
                       [n8n: orquestación de flujos] → [Base de datos (Supabase/Postgres)]
                                              ↓
                       [Notificaciones: email / WhatsApp]${auto ? "  ·  [APIs de terceros]" : ""}
\`\`\`

## 2. Componentes

| Componente | Tecnología | Responsabilidad |
|---|---|---|
${web ? "| Frontend | HTML5 + Tailwind CSS, hosting estático con CDN | Sitio público, formularios, SEO |\n" : ""}| Orquestación | n8n (autoalojado o cloud) | Flujos, reintentos, alertas |
| Datos | Supabase (Postgres) con RLS | Leads, registros de procesos, auditoría |
| Notificaciones | Email transaccional + WhatsApp | Avisos al equipo y al cliente final |

## 3. Integraciones

| Sistema | Propósito | Mecanismo |
|---|---|---|
${integraciones.join("\n") || "| Por definir | | |"}

## 4. Datos y seguridad

- Marco legal: ${ley ? `${ley}.` : "normativa local de protección de datos."} Consentimiento explícito y finalidad declarada en cada formulario.
- Datos personales cifrados en tránsito (TLS 1.2+) y en reposo; acceso con mínimos privilegios.
- Claves de API solo en variables de entorno del servidor; nunca en el navegador ni en el repositorio.
- Retención: los leads se conservan mientras exista relación comercial, y se eliminan a solicitud del titular.

## 5. Entornos y despliegue

| Entorno | Uso |
|---|---|
| Desarrollo | Construcción y pruebas internas |
| Staging | Validación del cliente (Sprint 2-3) |
| Producción | Publicación tras la aprobación del Sprint 3 |
${web && r.presencia ? `\n**Dominio:** ${r.presencia.tiene_dominio ? `${o(r.presencia.dominio)} (existente: se configuran DNS, SSL y registros SPF/DKIM)` : "por registrar"}${r.presencia.correo_corporativo ? ` · **Correo corporativo:** ${e(r.presencia.correo_corporativo)}` : ""}\n` : ""}
## 6. Observabilidad

- Registro de ejecuciones de n8n con alerta por email cuando un flujo falla.
- Analítica web con respeto al consentimiento de cookies.
`;
}

// ---------- 4. UX/UI ----------
const TIPOGRAFIA: Record<string, string> = {
  Tradicional: "Serif clásica para títulos (ej. Fraunces o Playfair Display) + sans legible para el cuerpo (ej. Source Sans 3).",
  Moderno: "Sans geométrica (ej. Manrope o Inter) en títulos y cuerpo, con pesos contrastados.",
  Cálido: "Sans humanista (ej. Nunito Sans) con esquinas redondeadas y titulares en serif suave.",
};

function uxui(c: ContextoDocumento): string {
  const { r, empresa, f, web } = datosBase(c);
  const p = r.presencia;
  const tono = p?.tono_marca || "Moderno";
  const paginas = [
    "Inicio (propuesta de valor + llamada a la acción principal)",
    ...(r.especialidades ?? []).map((s) => `${e(s)}`),
    "Sobre nosotros / equipo",
    ...(f?.addons_web ?? []).filter((a) => /agend|reserv|cotiz/i.test(a)).map((a) => e(a)),
    "Contacto (formulario + mapa + horario)",
  ];

  return `# UX/UI Specs: ${empresa}

## 1. Identidad visual

| Atributo | Definición |
|---|---|
| Tono de marca | ${e(tono)} |
| Paleta indicada por el cliente | ${o(p?.paleta_colores, "Por definir con el cliente")} |
| Tipografía sugerida | ${TIPOGRAFIA[tono] ?? TIPOGRAFIA.Moderno} |

La paleta final se valida con contraste mínimo de 4,5:1 para texto normal y de 3:1 para texto grande y componentes de interfaz.

## 2. Estructura del sitio
${web ? `\n${paginas.map((x, i) => `${i + 1}. ${x}`).join("\n")}\n` : "\n_El cliente no solicitó sitio web: aplica solo a los correos y mensajes de las automatizaciones._\n"}
## 3. Componentes clave

- Header fijo con logo, navegación y botón de contacto visible.
- Hero con titular orientado a beneficio, subtítulo y una única llamada a la acción.
- Tarjetas de servicios con ícono, beneficio y enlace.
- Prueba social: reseñas, logos de clientes o casos.
- Formulario corto (nombre, empresa, WhatsApp) con mensaje de privacidad.
- Footer con datos legales, horario y enlaces a redes.

## 4. Accesibilidad (WCAG 2.1 AA)

- [ ] Contraste de color AA en todo el texto e íconos funcionales.
- [ ] Navegación completa con teclado y foco visible.
- [ ] Textos alternativos en imágenes informativas.
- [ ] Formularios con etiquetas asociadas y errores descritos en texto.
- [ ] Jerarquía de encabezados correcta (un solo H1 por página).
- [ ] Contenido legible al 200% de zoom sin scroll horizontal.
- [ ] Respeto de \`prefers-reduced-motion\`.

## 5. Responsive

Diseño mobile-first con breakpoints en 640, 768, 1024 y 1280 px. Los botones táctiles miden como mínimo 44 × 44 px.
`;
}

// ---------- 5. Dev notes ----------
function devNotes(c: ContextoDocumento): string {
  const { r, empresa, f, web, auto } = datosBase(c);
  const tareas: string[] = [];
  if (web) {
    tareas.push("- [ ] Maquetar el sitio (HTML + Tailwind) según UX_UI_Specs.md.");
    tareas.push("- [ ] Conectar el formulario al webhook de n8n (`{nombre, empresa, whatsapp, origen}`).");
    (f?.addons_web ?? []).forEach((a) => tareas.push(`- [ ] Add-on: ${e(a)}.`));
    (f?.modulos_ia ?? []).forEach((m) => tareas.push(`- [ ] Módulo IA: ${e(m)} (prompt versionado, límites de uso y registro de costos).`));
    (f?.pasarelas_pago ?? []).forEach((pp) => tareas.push(`- [ ] Integrar ${e(pp)} en modo sandbox y luego producción; validar el webhook de confirmación de pago.`));
  }
  const asis = notasAsistente(c, "es");
  if (asis) tareas.push(...asis.tareas);
  if (auto) (r.procesos_operativos ?? []).forEach((x) => tareas.push(`- [ ] Flujo n8n: ${e(x)} (manejo de errores + alerta por email).`));

  return `# Dev Notes: ${empresa}

## 1. Configuración inicial

- Repositorio privado con ramas \`main\` (producción) y \`develop\`.
- Variables de entorno en \`.env\` (nunca en el repositorio): claves de APIs, pasarelas y credenciales de base de datos.
- Moneda de los montos: \`${c.config.branding.moneda}\`. Formatear con \`Intl.NumberFormat\`.

## 2. Tareas de implementación

${tareas.join("\n") || "- [ ] Por definir"}

## 3. Convenciones

- Todo texto visible para el cliente final se trata con "usted" y en el idioma local.
- Los flujos n8n siguen el patrón: validar entrada → leer → procesar → guardar → responder, con errores en formato \`{ ok: false, error }\`.
- Cada integración se prueba primero en sandbox.

## 4. QA antes del lanzamiento

- [ ] Lighthouse ≥ 90 en Performance, Accessibility y SEO (móvil).
- [ ] Pruebas de formularios y pagos de extremo a extremo.
- [ ] Revisión de textos legales y aviso de privacidad.
- [ ] Respaldo de la configuración de n8n exportado.

## 5. Datos de contacto del proyecto

- Cliente: ${o(c.cliente.nombre)} · ${o(c.cliente.email)} · ${o(c.cliente.telefono)}
${c.notas.trim() ? `\n## 6. Notas del consultor\n\n${c.notas.trim().split("\n").map((l) => `> ${e(l)}`).join("\n")}\n` : ""}`;
}

export function documentosEs(c: ContextoDocumento): Record<ColumnaDocumento, string> {
  return {
    propuesta_md: propuesta(c),
    prd_md: prd(c),
    trd_md: trd(c),
    ux_ui_md: uxui(c),
    dev_notes_md: devNotes(c),
  };
}
