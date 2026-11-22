// Configuración genérica (fallback) y normalización de config_diagnostico.
// El JSON lo genera un LLM: aquí se completa lo que falte para que la app nunca se rompa.
import type { ConfigDiagnostico, ItemConPrecio } from "./tipos";

export const CONFIG_GENERICA: ConfigDiagnostico = {
  branding: {
    titulo_header: "Consultoría tecnológica",
    subtitulo_header: "Diagnóstico digital para su negocio",
    aviso_legal_pie:
      "Sus datos se tratan de forma confidencial conforme a la normativa de protección de datos aplicable. No compartimos información con terceros.",
    moneda: "USD",
  },
  paso_2_negocio: {
    etiqueta_nombre_negocio: "Nombre de la empresa",
    placeholder_direccion: "Ej. Av. Principal 123, Ciudad",
    opciones_publico_objetivo: ["Particulares", "Empresas (B2B)", "Sector público", "Clientes internacionales"],
  },
  paso_3_presencia: { hint_paleta_colores: "Ej. Azul marino y blanco" },
  paso_4_especialidades: {
    titulo_paso: "Áreas de servicio",
    opciones: ["Servicio principal", "Servicio secundario", "Asesoría", "Soporte y mantenimiento", "Otro"],
  },
  paso_5_funcionalidades: {
    addons_web: [
      { nombre: "Agendamiento o reservas online", precio_base: 300 },
      { nombre: "Chatbot FAQ con IA", precio_base: 400 },
      { nombre: "Blog y gestor de contenidos", precio_base: 250 },
    ],
    pasarelas_pago: ["Stripe", "PayPal", "Mercado Pago"],
    modulos_ia: [{ nombre: "Recordatorios inteligentes por WhatsApp", precio_base: 350 }],
  },
  paso_6_automatizacion: {
    procesos_operativos: [
      { nombre: "Seguimiento automático de clientes potenciales", precio_base: 600 },
      { nombre: "Reportes operativos automáticos", precio_base: 500 },
    ],
  },
  precios_base: {
    sitio_web_core: 1200,
    automatizacion_base: 900,
    condiciones_pago_default: "50% al iniciar, 50% contra entrega en producción.",
  },
};

/** Textos de la config genérica en inglés (mismo orden que CONFIG_GENERICA). */
const GENERICA_EN = {
  branding: {
    titulo_header: "Technology consulting",
    subtitulo_header: "Digital diagnostic for your business",
    aviso_legal_pie:
      "Your data is handled confidentially under the applicable data protection regulations. We do not share information with third parties.",
  },
  paso_2_negocio: {
    etiqueta_nombre_negocio: "Company name",
    placeholder_direccion: "E.g. 123 Main Ave, City",
    opciones_publico_objetivo: ["Individuals", "Businesses (B2B)", "Public sector", "International clients"],
  },
  paso_3_presencia: { hint_paleta_colores: "E.g. Navy blue and white" },
  paso_4_especialidades: {
    titulo_paso: "Service areas",
    opciones: ["Main service", "Secondary service", "Advisory", "Support and maintenance", "Other"],
  },
  paso_5_funcionalidades: {
    addons_web: [{ nombre: "Online booking or reservations" }, { nombre: "AI FAQ chatbot" }, { nombre: "Blog and content manager" }],
    pasarelas_pago: ["Stripe", "PayPal", "Mercado Pago"],
    modulos_ia: [{ nombre: "Smart WhatsApp reminders" }],
  },
  paso_6_automatizacion: {
    procesos_operativos: [{ nombre: "Automatic lead follow-up" }, { nombre: "Automatic operational reports" }],
  },
  precios_base: { condiciones_pago_default: "50% upfront, 50% upon production delivery." },
};

const objeto = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};

const texto = (v: unknown, defecto: string): string => (typeof v === "string" && v.trim() ? v.trim() : defecto);

const numero = (v: unknown, defecto: number): number => {
  const n = typeof v === "string" ? Number(v.replace(/[^\d.-]/g, "")) : Number(v);
  return Number.isFinite(n) && n >= 0 ? n : defecto;
};

const textos = (v: unknown, defecto: string[]): string[] => {
  const lista = Array.isArray(v) ? [...new Set(v.filter((x) => typeof x === "string" && x.trim()).map((x) => x.trim()))] : [];
  return lista.length ? lista : defecto;
};

const items = (v: unknown, defecto: ItemConPrecio[]): ItemConPrecio[] => {
  const vistos = new Set<string>();
  const lista = (Array.isArray(v) ? v : [])
    .map((x) => objeto(x))
    .filter((x) => typeof x.nombre === "string" && x.nombre.trim())
    .map((x) => ({
      nombre: (x.nombre as string).trim(),
      ...(typeof x.descripcion === "string" && x.descripcion.trim() ? { descripcion: x.descripcion.trim() } : {}),
      precio_base: numero(x.precio_base, 0),
    }))
    .filter((x) => !vistos.has(x.nombre) && vistos.add(x.nombre));
  return lista.length ? lista : defecto;
};

/** El agente a veces escribe "CLP / PEN / USD" o "S/": se queda con el primer código ISO válido. */
function codigoMoneda(v: unknown, defecto: string): string {
  const candidato = typeof v === "string" ? v.toUpperCase().match(/\b[A-Z]{3}\b/)?.[0] : undefined;
  if (!candidato) return defecto;
  try {
    new Intl.NumberFormat("es", { style: "currency", currency: candidato });
    return candidato;
  } catch {
    return defecto;
  }
}

export interface ConfigNormalizada {
  config: ConfigDiagnostico;
  config_en: ConfigDiagnostico;
  tiene_en: boolean;
  es_generica: boolean;
}

/** Devuelve una config completa a partir de lo que haya en la columna (o la genérica si no hay nada). */
export function normalizarConfig(crudo: unknown): ConfigNormalizada {
  let valor = crudo;
  if (typeof valor === "string") {
    try {
      valor = JSON.parse(valor);
    } catch {
      valor = null;
    }
  }
  const raiz = objeto(valor);
  if (!Object.keys(raiz).length) {
    return { config: CONFIG_GENERICA, config_en: traducir(CONFIG_GENERICA, CONFIG_GENERICA as unknown as Record<string, unknown>, GENERICA_EN), tiene_en: true, es_generica: true };
  }
  const config = normalizarEs(raiz);
  const t = objeto(raiz.traduccion_en);
  const tiene_en = Object.keys(t).length > 0;
  return { config, config_en: tiene_en ? traducir(config, raiz, t) : config, tiene_en, es_generica: false };
}

function normalizarEs(raiz: Record<string, unknown>): ConfigDiagnostico {
  const G = CONFIG_GENERICA;
  const b = objeto(raiz.branding);
  const p2 = objeto(raiz.paso_2_negocio);
  const p3 = objeto(raiz.paso_3_presencia);
  const p4 = objeto(raiz.paso_4_especialidades);
  const p5 = objeto(raiz.paso_5_funcionalidades);
  const p6 = objeto(raiz.paso_6_automatizacion);
  const pb = objeto(raiz.precios_base);

  return {
    branding: {
      titulo_header: texto(b.titulo_header, G.branding.titulo_header),
      subtitulo_header: texto(b.subtitulo_header, G.branding.subtitulo_header),
      aviso_legal_pie: texto(b.aviso_legal_pie, G.branding.aviso_legal_pie),
      moneda: codigoMoneda(b.moneda, G.branding.moneda),
    },
    paso_2_negocio: {
      etiqueta_nombre_negocio: texto(p2.etiqueta_nombre_negocio, G.paso_2_negocio.etiqueta_nombre_negocio),
      placeholder_direccion: texto(p2.placeholder_direccion, G.paso_2_negocio.placeholder_direccion),
      opciones_publico_objetivo: textos(p2.opciones_publico_objetivo, G.paso_2_negocio.opciones_publico_objetivo),
    },
    paso_3_presencia: { hint_paleta_colores: texto(p3.hint_paleta_colores, G.paso_3_presencia.hint_paleta_colores) },
    paso_4_especialidades: {
      titulo_paso: texto(p4.titulo_paso, G.paso_4_especialidades.titulo_paso),
      opciones: textos(p4.opciones, G.paso_4_especialidades.opciones),
    },
    paso_5_funcionalidades: {
      addons_web: items(p5.addons_web, G.paso_5_funcionalidades.addons_web),
      pasarelas_pago: textos(p5.pasarelas_pago, G.paso_5_funcionalidades.pasarelas_pago),
      modulos_ia: items(p5.modulos_ia, G.paso_5_funcionalidades.modulos_ia),
    },
    paso_6_automatizacion: {
      procesos_operativos: items(p6.procesos_operativos, G.paso_6_automatizacion.procesos_operativos),
    },
    precios_base: {
      sitio_web_core: numero(pb.sitio_web_core, G.precios_base.sitio_web_core),
      automatizacion_base: numero(pb.automatizacion_base, G.precios_base.automatizacion_base),
      condiciones_pago_default: texto(pb.condiciones_pago_default, G.precios_base.condiciones_pago_default),
    },
  };
}

/** Nombre de cada elemento de una lista cruda (string o {nombre}). */
const nombreCrudo = (x: unknown): string =>
  typeof x === "string" ? x.trim() : typeof objeto(x).nombre === "string" ? (objeto(x).nombre as string).trim() : "";

/**
 * Empareja por posición la lista cruda en español con su traducción (el prompt exige mismo orden y largo)
 * y devuelve nombre_es → nombre_en. Si los largos no coinciden, no se traduce esa lista.
 */
function mapaTraduccion(crudaEs: unknown, crudaEn: unknown): Map<string, string> {
  const m = new Map<string, string>();
  if (!Array.isArray(crudaEs) || !Array.isArray(crudaEn) || crudaEs.length !== crudaEn.length) return m;
  crudaEs.forEach((x, i) => {
    const es = nombreCrudo(x);
    const en = nombreCrudo(crudaEn[i]);
    if (es && en) m.set(es, en);
  });
  return m;
}

/** Config en inglés: textos de `t` (traduccion_en), estructura y precios de la config en español. */
function traducir(es: ConfigDiagnostico, crudaEs: Record<string, unknown>, tCrudo: unknown): ConfigDiagnostico {
  const t = objeto(tCrudo);
  const sec = (o: Record<string, unknown>, k: string) => objeto(o[k]);
  const lista = (seccion: string, campo: string, valores: string[]) => {
    const m = mapaTraduccion(sec(crudaEs, seccion)[campo], sec(t, seccion)[campo]);
    return valores.map((v) => m.get(v) ?? v);
  };
  const conPrecio = (seccion: string, campo: string, valores: ItemConPrecio[]) => {
    const m = mapaTraduccion(sec(crudaEs, seccion)[campo], sec(t, seccion)[campo]);
    // Descripción en inglés: mismo emparejamiento por posición que los nombres.
    const crudaEsLista = sec(crudaEs, seccion)[campo];
    const crudaEnLista = sec(t, seccion)[campo];
    const desc = new Map<string, string>();
    if (Array.isArray(crudaEsLista) && Array.isArray(crudaEnLista) && crudaEsLista.length === crudaEnLista.length) {
      crudaEsLista.forEach((x, i) => {
        const d = objeto(crudaEnLista[i]).descripcion;
        if (typeof d === "string" && d.trim()) desc.set(nombreCrudo(x), d.trim());
      });
    }
    return valores.map((v) => ({
      nombre: m.get(v.nombre) ?? v.nombre,
      ...(desc.get(v.nombre) || v.descripcion ? { descripcion: desc.get(v.nombre) ?? v.descripcion } : {}),
      precio_base: v.precio_base,
    }));
  };
  const b = sec(t, "branding");
  const p2 = sec(t, "paso_2_negocio");
  const p4 = sec(t, "paso_4_especialidades");

  return {
    branding: {
      titulo_header: texto(b.titulo_header, es.branding.titulo_header),
      subtitulo_header: texto(b.subtitulo_header, es.branding.subtitulo_header),
      aviso_legal_pie: texto(b.aviso_legal_pie, es.branding.aviso_legal_pie),
      moneda: es.branding.moneda,
    },
    paso_2_negocio: {
      etiqueta_nombre_negocio: texto(p2.etiqueta_nombre_negocio, es.paso_2_negocio.etiqueta_nombre_negocio),
      placeholder_direccion: texto(p2.placeholder_direccion, es.paso_2_negocio.placeholder_direccion),
      opciones_publico_objetivo: lista("paso_2_negocio", "opciones_publico_objetivo", es.paso_2_negocio.opciones_publico_objetivo),
    },
    paso_3_presencia: { hint_paleta_colores: texto(sec(t, "paso_3_presencia").hint_paleta_colores, es.paso_3_presencia.hint_paleta_colores) },
    paso_4_especialidades: {
      titulo_paso: texto(p4.titulo_paso, es.paso_4_especialidades.titulo_paso),
      opciones: lista("paso_4_especialidades", "opciones", es.paso_4_especialidades.opciones),
    },
    paso_5_funcionalidades: {
      addons_web: conPrecio("paso_5_funcionalidades", "addons_web", es.paso_5_funcionalidades.addons_web),
      pasarelas_pago: lista("paso_5_funcionalidades", "pasarelas_pago", es.paso_5_funcionalidades.pasarelas_pago),
      modulos_ia: conPrecio("paso_5_funcionalidades", "modulos_ia", es.paso_5_funcionalidades.modulos_ia),
    },
    paso_6_automatizacion: {
      procesos_operativos: conPrecio("paso_6_automatizacion", "procesos_operativos", es.paso_6_automatizacion.procesos_operativos),
    },
    precios_base: {
      ...es.precios_base,
      condiciones_pago_default: texto(sec(t, "precios_base").condiciones_pago_default, es.precios_base.condiciones_pago_default),
    },
  };
}

/** Extrae el nombre de la ley citada en el aviso legal (ej. "Ley 19.628", "Ley N.° 29733"). */
export function leyDatos(config: ConfigDiagnostico): string | null {
  return config.branding.aviso_legal_pie.match(/Ley\s+(?:N\.?\s*°?\s*|Nº\s*|No\.\s*)?[\d.]+/i)?.[0] ?? null;
}
