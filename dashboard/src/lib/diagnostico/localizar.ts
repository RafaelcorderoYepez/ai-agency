// Las respuestas del survey guardan SIEMPRE el nombre de opción en español (idioma canónico):
// así el servidor valida contra una sola lista y el consultor puede ver/generar en cualquier idioma.
// Aquí se traducen esos nombres al idioma de visualización emparejando las dos configs por posición.
import { PLANES, esPlanId } from "../hablahora/planes";
import type { ConfigDiagnostico, PrecioDetalle, RespuestasSurvey } from "./tipos";

export type Traductor = (nombreEs: string) => string;

export function traductor(es: ConfigDiagnostico, loc: ConfigDiagnostico): Traductor {
  if (es === loc) return (n) => n;
  const m = new Map<string, string>();
  const zip = (a: string[], b: string[]) => a.forEach((x, i) => b[i] && m.set(x, b[i]));
  const nombres = (l: { nombre: string }[]) => l.map((x) => x.nombre);
  zip(es.paso_2_negocio.opciones_publico_objetivo, loc.paso_2_negocio.opciones_publico_objetivo);
  zip(es.paso_4_especialidades.opciones, loc.paso_4_especialidades.opciones);
  zip(nombres(es.paso_5_funcionalidades.addons_web), nombres(loc.paso_5_funcionalidades.addons_web));
  zip(es.paso_5_funcionalidades.pasarelas_pago, loc.paso_5_funcionalidades.pasarelas_pago);
  zip(nombres(es.paso_5_funcionalidades.modulos_ia), nombres(loc.paso_5_funcionalidades.modulos_ia));
  zip(nombres(es.paso_6_automatizacion.procesos_operativos), nombres(loc.paso_6_automatizacion.procesos_operativos));
  return (n) => m.get(n) ?? n;
}

export function localizarRespuestas(r: RespuestasSurvey, t: Traductor): RespuestasSurvey {
  const l = (x?: string[]) => x?.map(t);
  return {
    ...r,
    negocio: { ...r.negocio, publico_objetivo: r.negocio.publico_objetivo.map(t) },
    especialidades: l(r.especialidades),
    funcionalidades: r.funcionalidades && {
      addons_web: r.funcionalidades.addons_web.map(t),
      pasarelas_pago: r.funcionalidades.pasarelas_pago.map(t),
      modulos_ia: r.funcionalidades.modulos_ia.map(t),
    },
    procesos_operativos: l(r.procesos_operativos),
  };
}

/** Conceptos fijos del motor de precios (por id de línea). */
export const CONCEPTOS_BASE: Record<"es" | "en", Record<string, string>> = {
  es: { "web-core": "Sitio web corporativo (base)", "auto-base": "Automatización operativa (base)" },
  en: { "web-core": "Corporate website (base)", "auto-base": "Operational automation (base)" },
};

/** Conceptos de HablaHora (el nombre del plan es un nombre propio y no se traduce). */
const CONCEPTOS_HABLAHORA = {
  es: { impl: (p: string) => `Implementación asistente HablaHora (plan ${p})`, cuota: (p: string) => `Suscripción mensual HablaHora (plan ${p})` },
  en: { impl: (p: string) => `HablaHora assistant setup (${p} plan)`, cuota: (p: string) => `HablaHora monthly subscription (${p} plan)` },
};

/** La línea de implementación se traduce solo si el consultor no le cambió el texto. */
export function conceptoImplementacion(concepto: string, idioma: "es" | "en"): string {
  for (const plan of Object.values(PLANES)) {
    if (concepto === CONCEPTOS_HABLAHORA.es.impl(plan.nombre)) return CONCEPTOS_HABLAHORA[idioma].impl(plan.nombre);
  }
  return concepto;
}

/**
 * Traduce los conceptos del desglose. Una línea fija se traduce solo si el consultor no le cambió
 * el texto; las líneas de catálogo, solo si siguen llamándose como la opción en español.
 */
export function localizarDetalle(d: PrecioDetalle, t: Traductor, idioma: "es" | "en"): PrecioDetalle {
  const c = d.cuota_mensual;
  const cuota_mensual = c && esPlanId(c.plan) && c.concepto === CONCEPTOS_HABLAHORA.es.cuota(PLANES[c.plan].nombre)
    ? { ...c, concepto: CONCEPTOS_HABLAHORA[idioma].cuota(PLANES[c.plan].nombre) }
    : c;
  return {
    ...d,
    ...(cuota_mensual && { cuota_mensual }),
    lineas: d.lineas.map((l) => {
      if (l.id === "asistente-impl") return { ...l, concepto: conceptoImplementacion(l.concepto, idioma) };
      const fijo = CONCEPTOS_BASE.es[l.id];
      const concepto = fijo ? (l.concepto === fijo ? CONCEPTOS_BASE[idioma][l.id] : l.concepto) : t(l.concepto);
      return { ...l, concepto };
    }),
  };
}
