// Documento Markdown de la propuesta personalizada (Agente 4.2) para enviar al cliente, con la misma
// estructura numerada que la propuesta de plantilla. Solo incluye los campos dirigidos al cliente:
// supuestos_resueltos, pendientes_confirmar y notas_internas son internos y NUNCA entran en el
// documento, el PDF ni el .md. El membrete y la firma los pinta components/propuestas/Membrete.tsx.
import { e } from "../diagnostico/documentos";
import { esPlanId } from "../hablahora/planes";
import { inversionMarkdown, normasCumplimiento, slaMarkdown, suscripcionBloque, type ItemInversion } from "../propuestas/comun";
import type { PropuestaPersonalizada } from "./tipos";

const TXT = {
  es: {
    situacion: "Situación actual", solucion: "Solución propuesta", incluye: "Qué incluye", impacto: "Impacto esperado",
    plan: "Plan de implementación", duracion: "Duración", fase: "Fase", hito: "Hito", kpis: "Indicadores de éxito",
    inversion: "Inversión", setup: "Implementación", mensual: "Mensualidad / variable", roi: "Retorno de la inversión",
    escala: "Después del piloto", garantia: "Garantía", cumplimiento: "Cumplimiento regulatorio y accesibilidad",
    sla: "Nivel de servicio (SLA)", noIncluye: "Lo que no incluye", faq: "Preguntas frecuentes", pasos: "Próximos pasos",
    netos: (m: string) => `Valores netos en ${m}; el impuesto se agrega según la legislación vigente.`,
    detalle: "Detalle", concepto: "Concepto",
  },
  en: {
    situacion: "Current situation", solucion: "Proposed solution", incluye: "What it includes", impacto: "Expected impact",
    plan: "Implementation plan", duracion: "Duration", fase: "Phase", hito: "Milestone", kpis: "Success indicators",
    inversion: "Investment", setup: "Implementation", mensual: "Monthly fee / variable", roi: "Return on investment",
    escala: "After the pilot", garantia: "Guarantee", cumplimiento: "Regulatory compliance and accessibility",
    sla: "Service level agreement (SLA)", noIncluye: "Not included", faq: "Frequently asked questions", pasos: "Next steps",
    netos: (m: string) => `Net amounts in ${m}; tax is added according to current legislation.`,
    detalle: "Details", concepto: "Item",
  },
};

/** Texto multilínea en Markdown: se escapa línea a línea para conservar los saltos. */
const parrafo = (t?: string) => (t ?? "").split("\n").map((l) => e(l)).filter(Boolean).join("\n");

export function propuestaAMarkdown(p: PropuestaPersonalizada): string {
  const idioma = p.meta?.idioma === "en" ? "en" : "es";
  const t = TXT[idioma];
  const sol = p.solucion_propuesta;
  const pil = p.estructura_piloto;
  const inv = p.inversion_y_precios;
  const op1 = inv?.opcion_1_piloto;
  const moneda = inv?.moneda || p.meta?.moneda || "USD";
  let n = 0;
  const h2 = (titulo: string) => `## ${++n}. ${titulo}`;
  const partes: string[] = [`# ${e(p.titulo_propuesta)}`];

  if (p.diagnostico_situacion_actual) partes.push(h2(t.situacion), parrafo(p.diagnostico_situacion_actual));

  if (sol) {
    partes.push(h2(`${t.solucion}${sol.nombre_sistema ? `: ${e(sol.nombre_sistema)}` : ""}`));
    for (const m of sol.entregables_clave ?? []) {
      partes.push(`### ${e(m.modulo)}`);
      if (m.que_incluye) partes.push(`**${t.incluye}:** ${e(m.que_incluye)}`);
      if (m.impacto_esperado) partes.push(`**${t.impacto}:** ${e(m.impacto_esperado)}`);
    }
  }

  if (pil) {
    // Plan e inversión siempre empiezan en página nueva: son las secciones largas del documento.
    partes.push("\\pagebreak", h2(t.plan));
    if (pil.duracion) partes.push(`**${t.duracion}:** ${e(pil.duracion)}`);
    if (pil.fases_implementacion?.length) {
      partes.push([`| ${t.fase} | ${t.hito} |`, "|---|---|", ...pil.fases_implementacion.map((f) => `| ${e(f.semana)} | ${e(f.hito)} |`)].join("\n"));
    }
    if (pil.kpis_exito?.length) partes.push(`### ${t.kpis}`, pil.kpis_exito.map((k) => `- ${e(k)}`).join("\n"));
  }

  if (inv) {
    partes.push("\\pagebreak", h2(t.inversion));
    const items: ItemInversion[] = (inv.desglose ?? [])
      .filter((d) => d && d.concepto && Number.isFinite(Number(d.monto)))
      .map((d) => ({ bloque: d.bloque || t.inversion, concepto: d.concepto!, detalle: d.detalle ?? null, monto: Number(d.monto) }));
    if (items.length) {
      partes.push(inversionMarkdown(items, moneda, Number(inv.descuento_pct) || 0, idioma), `> ${t.netos(moneda)}`);
    } else if (op1) {
      // Propuestas generadas antes del desglose: se muestran sus importes en texto.
      partes.push(
        [`| ${t.concepto} | ${t.detalle} |`, "|---|---|",
          ...(op1.setup_inicial ? [`| ${t.setup} | ${e(op1.setup_inicial)} |`] : []),
          ...(op1.mensualidad_o_variable ? [`| ${t.mensual} | ${e(op1.mensualidad_o_variable)} |`] : [])].join("\n"),
      );
    }
    // Suscripción HablaHora: el agente solo elige el plan y escribe la nota; los montos salen del catálogo.
    const sus = inv.suscripcion_mensual;
    const bloqueSus = sus && esPlanId(sus.plan) ? suscripcionBloque(sus.plan, moneda, idioma) : "";
    if (bloqueSus) partes.push(bloqueSus, ...(sus?.nota ? [`> ${e(sus.nota)}`] : []));
    if (op1?.justificacion_roi) partes.push(`**${t.roi}:** ${e(op1.justificacion_roi)}`);
    if (inv.opcion_2_escala) partes.push(`### ${t.escala}: ${e(inv.opcion_2_escala.nombre)}`, parrafo(inv.opcion_2_escala.condiciones));
    if (inv.garantia_o_reversion_riesgo) partes.push(`### ${t.garantia}`, `> ${e(inv.garantia_o_reversion_riesgo)}`);
  }

  partes.push(h2(t.cumplimiento), normasCumplimiento(moneda, idioma).map((x) => `- **${x.norma}:** ${x.detalle}`).join("\n"));
  partes.push(h2(t.sla), slaMarkdown(idioma));

  if (sol?.lo_que_no_incluye?.length) partes.push(h2(t.noIncluye), sol.lo_que_no_incluye.map((x) => `- ${e(x)}`).join("\n"));

  // Las objeciones se presentan al cliente como preguntas frecuentes.
  if (p.manejo_objeciones?.length) {
    partes.push(h2(t.faq));
    for (const o of p.manejo_objeciones) partes.push(`**${e(o.objecion)}**`, parrafo(o.respuesta_comercial));
  }

  if (p.proximos_pasos?.length) {
    partes.push(h2(t.pasos), p.proximos_pasos.map((x, i) => `> ${i + 1}. ${e(x.replace(/^(Paso|Step) \d+:\s*/i, ""))}`).join("\n"));
  }
  return partes.join("\n\n") + "\n";
}
