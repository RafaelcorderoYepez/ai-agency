// Punto de entrada de los documentos: traduce selecciones y desglose al idioma pedido y aplica su plantilla.
import { documentosEs, suscripcionDe, type ContextoDocumento } from "./documentos";
import { documentosEn } from "./documentos_en";
import { localizarDetalle, localizarRespuestas, traductor } from "./localizar";
import { PLANES, precioEn } from "../hablahora/planes";
import { impuestoDe } from "../propuestas/comun";
import { formatoMoneda, total } from "./precios";
import type { ColumnaDocumento, DatosCliente, PrecioDetalle, RespuestaConfig, RespuestasSurvey } from "./tipos";

export type IdiomaDoc = "es" | "en";

export const TITULOS_DOCS: Record<IdiomaDoc, Record<ColumnaDocumento, { titulo: string; archivo: string }>> = {
  es: {
    propuesta_md: { titulo: "Propuesta Comercial", archivo: "Propuesta_Comercial.md" },
    prd_md: { titulo: "PRD.md", archivo: "PRD.md" },
    trd_md: { titulo: "TRD.md", archivo: "TRD.md" },
    ux_ui_md: { titulo: "UX_UI_Specs.md", archivo: "UX_UI_Specs.md" },
    dev_notes_md: { titulo: "Dev_Notes.md", archivo: "Dev_Notes.md" },
  },
  en: {
    propuesta_md: { titulo: "Commercial Proposal", archivo: "Commercial_Proposal.md" },
    prd_md: { titulo: "PRD.md", archivo: "PRD.md" },
    trd_md: { titulo: "TRD.md", archivo: "TRD.md" },
    ux_ui_md: { titulo: "UX_UI_Specs.md", archivo: "UX_UI_Specs.md" },
    dev_notes_md: { titulo: "Dev_Notes.md", archivo: "Dev_Notes.md" },
  },
};

export interface EntradaDocumentos {
  proyecto: RespuestaConfig;
  cliente: DatosCliente;
  respuestas: RespuestasSurvey;
  detalle: PrecioDetalle;
  condiciones: string;
  notas: string;
  fecha: Date;
}

function contexto(x: EntradaDocumentos, idioma: IdiomaDoc): ContextoDocumento {
  const config = idioma === "en" ? x.proyecto.config_en : x.proyecto.config;
  const t = traductor(x.proyecto.config, config);
  return {
    config,
    nicho: x.proyecto.nicho_objetivo,
    cliente: x.cliente,
    respuestas: localizarRespuestas(x.respuestas, t),
    detalle: localizarDetalle(x.detalle, t, idioma),
    condiciones: x.condiciones,
    notas: x.notas,
    fecha: x.fecha,
  };
}

export function generarDocumentos(x: EntradaDocumentos, idioma: IdiomaDoc): Record<ColumnaDocumento, string> {
  const c = contexto(x, idioma);
  return idioma === "en" ? documentosEn(c) : documentosEs(c);
}

/** Asunto y cuerpo del mailto con el resumen de la propuesta, en el idioma del documento. */
export function correoPropuesta(x: EntradaDocumentos, idioma: IdiomaDoc): { asunto: string; cuerpo: string } {
  const c = contexto(x, idioma);
  const r = c.respuestas;
  const empresa = r.negocio.nombre_negocio || x.cliente.nombre;
  const monto = formatoMoneda(total(c.detalle), c.config.branding.moneda);
  // Cuota mensual de HablaHora: montos del catálogo salvo cuota editada por el consultor (ver suscripcionDe).
  const sus = c.detalle.cuota_mensual ? suscripcionDe(c) : null;
  const cat = sus ? precioEn(sus.plan, sus.moneda) : null;
  const cuota = sus ? (sus.ajuste?.cuota ?? cat?.cuota) : undefined;
  const impSus = impuestoDe(c.config.branding.moneda);
  const cuotaTxt = sus && cuota !== undefined ? `${formatoMoneda(cuota, c.config.branding.moneda)}${impSus.tasa ? ` + ${impSus.nombre}` : ""}` : "";
  const planNombre = sus ? PLANES[sus.plan].nombre : "";
  if (idioma === "en") {
    const servicios = [r.solicita_web && "website", r.solicita_automatizacion && "operational automation"].filter(Boolean).join(" and ");
    return {
      asunto: `Commercial proposal: ${empresa}`,
      cuerpo: [
        `Dear ${x.cliente.nombre},`,
        "",
        `Thank you for completing our diagnostic. Please find our proposal for ${empresa}${servicios ? ` (${servicios})` : ""}.`,
        "",
        `Total investment: ${monto}`,
        ...(cuotaTxt ? [`HablaHora customer assistant (${planNombre} plan): ${cuotaTxt} per month, billed monthly in advance from go-live, separate from the investment above.`] : []),
        `Payment terms: ${x.condiciones}`,
        "",
        "The full proposal is attached as a PDF, including scope, the 3-sprint work plan and the service level agreement.",
        "Would a 30-minute call this week work for you to review it?",
        "",
        "Kind regards,",
        c.config.branding.titulo_header,
      ].join("\n"),
    };
  }
  const servicios = [r.solicita_web && "sitio web", r.solicita_automatizacion && "automatización operativa"].filter(Boolean).join(" y ");
  return {
    asunto: `Propuesta comercial: ${empresa}`,
    cuerpo: [
      `Estimado/a ${x.cliente.nombre}:`,
      "",
      `Gracias por completar nuestro diagnóstico. Le compartimos la propuesta para ${empresa}${servicios ? ` (${servicios})` : ""}.`,
      "",
      `Inversión total: ${monto}`,
      ...(cuotaTxt ? [`Asistente de atención HablaHora (plan ${planNombre}): ${cuotaTxt} al mes, por mes anticipado desde la puesta en marcha, aparte de la inversión anterior.`] : []),
      `Condiciones de pago: ${x.condiciones}`,
      "",
      "Adjuntamos la propuesta completa en PDF, con el alcance, el plan de trabajo en 3 sprints y el nivel de servicio.",
      "¿Le acomoda una llamada de 30 minutos esta semana para revisarla?",
      "",
      "Saludos cordiales,",
      c.config.branding.titulo_header,
    ].join("\n"),
  };
}
