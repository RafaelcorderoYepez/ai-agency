// Modo vendedor: ficha de lo que vende la empresa que usa Malla AI para prospectar a otros negocios.
// Pura (sin acceso a datos): la validan la API y el formulario. La leen los agentes 1, 2 y 4 y los borradores de WhatsApp.

export interface ServicioOferta {
  nombre: string;
  descripcion: string;
  precio_referencial: string;
}

export interface OfertaVendedor {
  nombre_comercial: string;
  que_vende: string;
  servicios: ServicioOferta[];
  diferenciadores: string[];
  zona: string;
  condiciones: string;
}

export const OFERTA_VACIA: OfertaVendedor = {
  nombre_comercial: "",
  que_vende: "",
  servicios: [{ nombre: "", descripcion: "", precio_referencial: "" }],
  diferenciadores: [],
  zona: "",
  condiciones: "",
};

export const LIMITES_OFERTA = { servicios: 12, diferenciadores: 6 } as const;

const texto = (v: unknown, max: number): string => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** Valida y normaliza lo que envía el navegador. `null` = sin ficha (todo en blanco). */
export function sanearOferta(entrada: unknown): { ok: true; oferta: OfertaVendedor | null } | { ok: false; error: string } {
  if (entrada === null || entrada === undefined) return { ok: true, oferta: null };
  if (typeof entrada !== "object" || Array.isArray(entrada)) return { ok: false, error: "La oferta debe ser un objeto" };
  const e = entrada as Record<string, unknown>;

  const servicios = (Array.isArray(e.servicios) ? e.servicios : [])
    .slice(0, LIMITES_OFERTA.servicios)
    .map((s) => {
      const o = s && typeof s === "object" ? (s as Record<string, unknown>) : {};
      return { nombre: texto(o.nombre, 80), descripcion: texto(o.descripcion, 240), precio_referencial: texto(o.precio_referencial, 60) };
    })
    .filter((s) => s.nombre);
  const diferenciadores = (Array.isArray(e.diferenciadores) ? e.diferenciadores : [])
    .slice(0, LIMITES_OFERTA.diferenciadores)
    .map((d) => texto(d, 120))
    .filter(Boolean);
  const oferta: OfertaVendedor = {
    nombre_comercial: texto(e.nombre_comercial, 80),
    que_vende: texto(e.que_vende, 400),
    servicios,
    diferenciadores,
    zona: texto(e.zona, 160),
    condiciones: texto(e.condiciones, 400),
  };

  const vacia = !oferta.nombre_comercial && !oferta.que_vende && !servicios.length && !diferenciadores.length && !oferta.zona && !oferta.condiciones;
  if (vacia) return { ok: true, oferta: null };
  if (!oferta.nombre_comercial) return { ok: false, error: "Falta el nombre comercial" };
  if (!servicios.length) return { ok: false, error: "Agrega al menos un servicio o producto con nombre" };
  return { ok: true, oferta };
}

/** Lee lo guardado (jsonb) sin fiarse de su forma: null si no sirve. */
export function leerOferta(valor: unknown): OfertaVendedor | null {
  const r = sanearOferta(valor);
  return r.ok ? r.oferta : null;
}

/** 2 a 4 datos cortos para el borrador de WhatsApp (nunca precios ni condiciones: eso se habla en la llamada). */
export function ofertaParaMensaje(o: OfertaVendedor): string[] {
  return [...o.servicios.slice(0, 3).map((s) => s.nombre), ...o.diferenciadores.slice(0, 1)].slice(0, 4);
}
