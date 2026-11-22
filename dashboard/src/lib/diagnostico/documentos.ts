// Generador de los 5 documentos del Panel de Consultor a partir del survey + config del nicho.
// Son plantillas deterministas (sin LLM): se regeneran en vivo al editar precio, condiciones o notas.
// Este archivo: plantillas en español y utilidades compartidas. Inglés: documentos_en.ts. Entrada: generar.ts.
import { leyDatos } from "./config";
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
function propuesta(c: ContextoDocumento): string {
  const { r, empresa, moneda, f, ley, web, auto } = datosBase(c);
  const hoy = c.fecha;
  const alcance: string[] = [];
  if (web) {
    alcance.push(
      "### Sitio web corporativo",
      "Sitio web profesional, responsive y optimizado para buscadores (SEO local), con formulario de contacto conectado a su equipo comercial.",
      "",
      `**${o(c.config.paso_4_especialidades.titulo_paso)} a destacar:**`,
      lista(r.especialidades),
      "",
      "**Funcionalidades adicionales:**",
      lista(f?.addons_web),
      "",
      "**Módulos de inteligencia artificial:**",
      lista(f?.modulos_ia),
      "",
      "**Medios de pago integrados:**",
      lista(f?.pasarelas_pago, "_Sin pasarela de pago en esta etapa._"),
      "",
    );
  }
  if (auto) {
    alcance.push(
      "### Automatización operativa",
      "Flujos automatizados que eliminan tareas manuales repetitivas, con alertas a su equipo y trazabilidad de cada ejecución.",
      "",
      "**Procesos incluidos:**",
      lista(r.procesos_operativos, "- Proceso operativo a definir en el levantamiento inicial."),
      "",
    );
  }

  return `# Propuesta comercial: ${empresa}

**Preparada para:** ${o(c.cliente.nombre)}${r.negocio.razon_social ? ` · ${e(r.negocio.razon_social)}` : ""}
**Fecha:** ${fechaLarga(hoy)} · **Validez:** hasta el ${fechaLarga(sumarDias(hoy, 30))}
**Preparada por:** ${o(c.config.branding.titulo_header)}

---

## 1. Contexto

Gracias por completar nuestro diagnóstico. A partir de sus respuestas, proponemos un plan concreto para ${empresa}${c.nicho ? ` dentro del sector de ${e(c.nicho)}` : ""}, orientado a ${r.negocio.publico_objetivo.length ? `atraer y atender mejor a: ${r.negocio.publico_objetivo.map(e).join(", ")}` : "atraer y atender mejor a sus clientes"}.

## 2. Alcance del proyecto

${alcance.join("\n")}
### Fuera de alcance
- Producción de fotografía, video o redacción de contenidos extensos (se pueden cotizar aparte).
- Costos de terceros: dominio, hosting, licencias, comisiones de pasarelas de pago o tarifas de mensajería.
- Cambios de alcance posteriores a la aprobación del diseño, que se cotizan por separado.

## 3. Inversión

${tablaInversion(c)}

Valores expresados en ${moneda}. Los impuestos se aplican según la legislación vigente.

**Condiciones de pago:** ${o(c.condiciones)}

## 4. Marco legal y protección de datos

${e(c.config.branding.aviso_legal_pie)}

- Tratamos los datos personales de sus clientes${ley ? ` conforme a la ${ley}` : " conforme a la normativa local de protección de datos"}, solo para los fines del proyecto.
- Firmamos un acuerdo de confidencialidad y, si corresponde, un acuerdo de encargo de tratamiento de datos.
- El código, los contenidos y las cuentas creadas para el proyecto quedan a nombre de ${empresa}.

## 5. Plan de trabajo (3 sprints de 2 semanas)

| Sprint | Objetivo | Entregables |
|---|---|---|
| Sprint 1 (sem. 1-2) | Descubrimiento y diseño | Levantamiento de requerimientos, ${web ? "mapa del sitio y diseño visual aprobado" : "mapa de procesos actuales"}, accesos a herramientas |
| Sprint 2 (sem. 3-4) | Construcción | ${[web && "sitio web funcional en entorno de pruebas", auto && "flujos de automatización configurados"].filter(Boolean).join(" y ") || "componentes acordados"}, integraciones |
| Sprint 3 (sem. 5-6) | Pruebas y lanzamiento | QA, ajustes, capacitación a su equipo y puesta en producción |

## 6. Nivel de servicio (SLA)

| Indicador | Compromiso |
|---|---|
| Respuesta a consultas | 24 horas hábiles |
| Incidencias críticas (servicio caído) | Atención en 4 horas hábiles |
| Incidencias menores | Resolución en 3 días hábiles |
| Garantía post-lanzamiento | 30 días de corrección de errores sin costo |
| Disponibilidad del hosting recomendado | 99,5% mensual |

## 7. Próximos pasos

1. Revisión de esta propuesta y resolución de dudas en una llamada de 30 minutos.
2. Firma de la propuesta y pago del primer hito.
3. Reunión de inicio del Sprint 1.

## 8. Aceptación

| | Por el cliente | Por la consultora |
|---|---|---|
| Nombre | ${o(c.cliente.nombre, "")} | |
| Empresa | ${o(r.negocio.razon_social || r.negocio.nombre_negocio, "")} | ${e(c.config.branding.titulo_header)} |
| Firma | | |
| Fecha | | |
`;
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

- El cliente entrega textos base, logo y accesos a sus herramientas en el Sprint 1.${c.notas.trim() ? `\n\n**Notas del consultor:**\n\n${c.notas.trim().split("\n").map((l) => `> ${e(l)}`).join("\n")}` : ""}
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
