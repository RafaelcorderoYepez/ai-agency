// Documento Markdown de la propuesta personalizada (Agente 4.2) para enviar al cliente.
// Solo incluye los campos dirigidos al cliente: supuestos_resueltos, pendientes_confirmar y
// notas_internas son internos y NUNCA entran en el documento, el PDF ni el .md.
import { e } from "../diagnostico/documentos";
import type { PropuestaPersonalizada } from "./tipos";

const TXT = {
  es: {
    situacion: "Situación actual", solucion: "Solución propuesta", incluye: "Qué incluye", impacto: "Impacto esperado",
    noIncluye: "Lo que no incluye", piloto: "Plan de implementación", duracion: "Duración", fase: "Fase", hito: "Hito", kpis: "Indicadores de éxito",
    inversion: "Inversión", moneda: "Moneda", setup: "Implementación", mensual: "Mensualidad / variable", roi: "Retorno de la inversión",
    escala: "Después del piloto", garantia: "Garantía", faq: "Preguntas frecuentes", pasos: "Próximos pasos",
  },
  en: {
    situacion: "Current situation", solucion: "Proposed solution", incluye: "What it includes", impacto: "Expected impact",
    noIncluye: "Not included", piloto: "Implementation plan", duracion: "Duration", fase: "Phase", hito: "Milestone", kpis: "Success indicators",
    inversion: "Investment", moneda: "Currency", setup: "Implementation", mensual: "Monthly fee / variable", roi: "Return on investment",
    escala: "After the pilot", garantia: "Guarantee", faq: "Frequently asked questions", pasos: "Next steps",
  },
};

/** Texto multilínea en Markdown: se escapa línea a línea para conservar los saltos. */
const parrafo = (t?: string) => (t ?? "").split("\n").map((l) => e(l)).filter(Boolean).join("\n");

export function propuestaAMarkdown(p: PropuestaPersonalizada): string {
  const t = TXT[p.meta?.idioma === "en" ? "en" : "es"];
  const sol = p.solucion_propuesta;
  const pil = p.estructura_piloto;
  const inv = p.inversion_y_precios;
  const op1 = inv?.opcion_1_piloto;
  const partes: string[] = [`# ${e(p.titulo_propuesta)}`];

  if (p.diagnostico_situacion_actual) partes.push(`## ${t.situacion}`, parrafo(p.diagnostico_situacion_actual));

  if (sol) {
    partes.push(`## ${t.solucion}${sol.nombre_sistema ? `: ${e(sol.nombre_sistema)}` : ""}`);
    for (const m of sol.entregables_clave ?? []) {
      partes.push(`### ${e(m.modulo)}`);
      if (m.que_incluye) partes.push(`**${t.incluye}:** ${e(m.que_incluye)}`);
      if (m.impacto_esperado) partes.push(`**${t.impacto}:** ${e(m.impacto_esperado)}`);
    }
    if (sol.lo_que_no_incluye?.length) partes.push(`### ${t.noIncluye}`, sol.lo_que_no_incluye.map((x) => `- ${e(x)}`).join("\n"));
  }

  if (pil) {
    partes.push(`## ${t.piloto}`);
    if (pil.duracion) partes.push(`**${t.duracion}:** ${e(pil.duracion)}`);
    if (pil.fases_implementacion?.length) {
      partes.push([`| ${t.fase} | ${t.hito} |`, "|---|---|", ...pil.fases_implementacion.map((f) => `| ${e(f.semana)} | ${e(f.hito)} |`)].join("\n"));
    }
    if (pil.kpis_exito?.length) partes.push(`### ${t.kpis}`, pil.kpis_exito.map((k) => `- ${e(k)}`).join("\n"));
  }

  if (inv) {
    partes.push(`## ${t.inversion}`);
    if (op1) {
      partes.push(`### ${e(op1.nombre)}`);
      partes.push(
        [`| | |`, "|---|---|", `| ${t.moneda} | ${e(inv.moneda)} |`,
          ...(op1.setup_inicial ? [`| ${t.setup} | ${e(op1.setup_inicial)} |`] : []),
          ...(op1.mensualidad_o_variable ? [`| ${t.mensual} | ${e(op1.mensualidad_o_variable)} |`] : [])].join("\n"),
      );
      if (op1.justificacion_roi) partes.push(`**${t.roi}:** ${e(op1.justificacion_roi)}`);
    }
    if (inv.opcion_2_escala) partes.push(`### ${t.escala}: ${e(inv.opcion_2_escala.nombre)}`, parrafo(inv.opcion_2_escala.condiciones));
    if (inv.garantia_o_reversion_riesgo) partes.push(`### ${t.garantia}`, parrafo(inv.garantia_o_reversion_riesgo));
  }

  // Las objeciones se presentan al cliente como preguntas frecuentes.
  if (p.manejo_objeciones?.length) {
    partes.push(`## ${t.faq}`);
    for (const o of p.manejo_objeciones) partes.push(`**${e(o.objecion)}**`, parrafo(o.respuesta_comercial));
  }

  if (p.proximos_pasos?.length) partes.push(`## ${t.pasos}`, p.proximos_pasos.map((x, i) => `${i + 1}. ${e(x.replace(/^(Paso|Step) \d+:\s*/i, ""))}`).join("\n"));

  return partes.join("\n\n") + "\n";
}
