// Motor de precios: el desglose inicial sale de los precio_base de la config según lo que
// eligió el cliente. Lo usan el servidor (al guardar el survey) y el panel del consultor.
import type { ConfigDiagnostico, ItemConPrecio, LineaPrecio, PrecioDetalle, RespuestasSurvey } from "./tipos";

function lineasDe(elegidos: string[] | undefined, catalogo: ItemConPrecio[], categoria: LineaPrecio["categoria"], prefijo: string) {
  const set = new Set(elegidos ?? []);
  return catalogo
    .filter((i) => set.has(i.nombre))
    .map((i, n) => ({ id: `${prefijo}-${n}`, concepto: i.nombre, categoria, monto: i.precio_base }));
}

export function detalleInicial(config: ConfigDiagnostico, r: RespuestasSurvey): PrecioDetalle {
  const lineas: LineaPrecio[] = [];
  const pb = config.precios_base;
  const f = config.paso_5_funcionalidades;
  if (r.solicita_web) {
    lineas.push({ id: "web-core", concepto: "Sitio web corporativo (base)", categoria: "web", monto: pb.sitio_web_core });
    lineas.push(...lineasDe(r.funcionalidades?.addons_web, f.addons_web, "web", "addon"));
    lineas.push(...lineasDe(r.funcionalidades?.modulos_ia, f.modulos_ia, "ia", "ia"));
  }
  if (r.solicita_automatizacion) {
    lineas.push({ id: "auto-base", concepto: "Automatización operativa (base)", categoria: "automatizacion", monto: pb.automatizacion_base });
    lineas.push(...lineasDe(r.procesos_operativos, config.paso_6_automatizacion.procesos_operativos, "automatizacion", "proc"));
  }
  return { lineas, descuento_pct: 0 };
}

export function subtotal(d: PrecioDetalle): number {
  return d.lineas.reduce((s, l) => s + (Number.isFinite(l.monto) ? l.monto : 0), 0);
}

export function total(d: PrecioDetalle): number {
  const pct = Math.min(100, Math.max(0, d.descuento_pct || 0));
  return Math.round(subtotal(d) * (1 - pct / 100) * 100) / 100;
}

/** Locale del país de cada moneda, para que el cliente vea su formato habitual (S/ 7,000.00 · $7.000). */
const LOCALE_MONEDA: Record<string, string> = {
  CLP: "es-CL", PEN: "es-PE", MXN: "es-MX", COP: "es-CO", ARS: "es-AR", UYU: "es-UY", BOB: "es-BO",
  PYG: "es-PY", GTQ: "es-GT", CRC: "es-CR", DOP: "es-DO", HNL: "es-HN", NIO: "es-NI", PAB: "es-PA",
  VES: "es-VE", EUR: "es-ES", USD: "es-US",
};

export function formatoMoneda(valor: number, moneda: string): string {
  try {
    return new Intl.NumberFormat(LOCALE_MONEDA[moneda] ?? "es-419", { style: "currency", currency: moneda, maximumFractionDigits: 2 }).format(valor);
  } catch {
    return `${valor.toLocaleString("es")} ${moneda}`;
  }
}
