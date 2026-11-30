// Motor de precios: el desglose inicial sale de los precio_base de la config según lo que
// eligió el cliente. Lo usan el servidor (al guardar el survey) y el panel del consultor.
import { PLANES, esPlanId, precioEn } from "../hablahora/planes";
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
  const a = r.asistente;
  if (a?.modalidad === "hablahora" && esPlanId(a.plan)) {
    const precio = precioEn(a.plan, config.branding.moneda);
    if (precio) {
      const nombre = PLANES[a.plan].nombre;
      lineas.push({ id: "asistente-impl", concepto: `Implementación asistente HablaHora (plan ${nombre})`, categoria: "asistente", monto: precio.implementacion });
      return {
        lineas,
        descuento_pct: 0,
        cuota_mensual: {
          plan: a.plan,
          concepto: `Suscripción mensual HablaHora (plan ${nombre})`,
          cuota: precio.cuota,
          conversaciones_incluidas: PLANES[a.plan].conversaciones,
          excedente_por_conversacion: precio.excedente,
        },
      };
    }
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

/**
 * Importe con el CÓDIGO de la moneda delante ("CLP 1.500.000", "PEN 2,500.00", "USD 1,479.00"), para las
 * pantallas internas donde conviven monedas y "$" sería ambiguo (CLP, USD, MXN, COP…). Respeta los
 * decimales de cada moneda (CLP sin decimales) y el formato de números de su país.
 */
export function importe(valor: number, moneda: string, decimales?: number): string {
  const locale = LOCALE_MONEDA[moneda] ?? "es-419";
  try {
    const d = decimales ?? new Intl.NumberFormat(locale, { style: "currency", currency: moneda }).resolvedOptions().maximumFractionDigits;
    return `${moneda} ${new Intl.NumberFormat(locale, { minimumFractionDigits: d, maximumFractionDigits: d }).format(valor)}`;
  } catch {
    return `${moneda} ${valor.toLocaleString("es")}`;
  }
}

/** Importe con el símbolo local ("$1.500.000", "S/ 2,500.00"): para lo que ve el cliente (propuesta, documentos, email). */
export function formatoMoneda(valor: number, moneda: string): string {
  try {
    return new Intl.NumberFormat(LOCALE_MONEDA[moneda] ?? "es-419", { style: "currency", currency: moneda, maximumFractionDigits: 2 }).format(valor);
  } catch {
    return `${valor.toLocaleString("es")} ${moneda}`;
  }
}
