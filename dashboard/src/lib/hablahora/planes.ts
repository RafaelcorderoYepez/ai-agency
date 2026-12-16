// Catálogo comercial de HablaHora (asistente de chat para reservas), vendido por la agencia como
// suscripción mensual + implementación única. ÚNICA fuente de planes y montos: la encuesta, los
// documentos y las propuestas leen de aquí; los agentes de IA nunca inventan un plan ni un precio.
// Los montos base están en USD (neto, sin impuesto) y se convierten con TASAS a la moneda del proyecto.
// Costos de referencia (BD de HablaHora, 2026-11-29): Sonnet 5.5 ≈ US$0,09 por conversación; se planifica con
// US$0,10. Cada plan deja ≥3x de margen sobre el costo máximo de IA con el cupo lleno (sin hosting ni soporte).
// Los mensajes por plantilla de WhatsApp los factura Meta directamente al negocio.

export const MODALIDADES = ["hablahora", "automatizacion", "recomiendame", "ninguno"] as const;
export type Modalidad = (typeof MODALIDADES)[number];

export const PLAN_IDS = ["esencial", "profesional", "avanzado"] as const;
export type PlanId = (typeof PLAN_IDS)[number];

export type CanalId = "web" | "whatsapp" | "instagram" | "messenger" | "calendar";

/**
 * `disponible: false` = todavía no se ofrece (Meta/Google deben aprobar la app para cuentas de terceros).
 * Cuando pasen las revisiones basta con ponerlos en true: encuesta, documentos y propuestas lo siguen solos.
 */
export const CANALES: Record<CanalId, { disponible: boolean }> = {
  web: { disponible: true },
  // Probado con Meta real (número de prueba): conversación y reservas, BAJA/ALTA y plantillas/recordatorios aprobados
  // (2026-12-13 a 16). Sin probar aún: un número propio de un negocio. Al cambiar la bandera, cambiar también PLANES_HABLAHORA en el
  // nodo «Preparar contexto» de flujo_agente_5_3.json.
  whatsapp: { disponible: true },
  instagram: { disponible: false },
  messenger: { disponible: false },
  calendar: { disponible: false },
};

export interface PlanHablahora {
  id: PlanId;
  nombre: string;
  /** Montos netos en USD. */
  usd: { cuota: number; implementacion: number; excedente: number };
  conversaciones: number;
  sitios: number;
  profesionales: number;
  fuentes_conocimiento: number;
  /** Canales del plan (incluye los aún no disponibles; usar `canalesOfrecidos`). */
  canales: CanalId[];
  /** Módulos de rubro (pedidos, inventario de vehículos). */
  modulos: boolean;
}

export const PLANES: Record<PlanId, PlanHablahora> = {
  esencial: {
    id: "esencial", nombre: "Esencial",
    usd: { cuota: 49, implementacion: 150, excedente: 0.25 },
    conversaciones: 150, sitios: 1, profesionales: 3, fuentes_conocimiento: 5,
    canales: ["web"], modulos: false,
  },
  profesional: {
    id: "profesional", nombre: "Profesional",
    usd: { cuota: 99, implementacion: 350, excedente: 0.25 },
    conversaciones: 300, sitios: 2, profesionales: 10, fuentes_conocimiento: 25,
    canales: ["web", "whatsapp"], modulos: false,
  },
  avanzado: {
    id: "avanzado", nombre: "Avanzado",
    usd: { cuota: 249, implementacion: 700, excedente: 0.25 },
    conversaciones: 800, sitios: 5, profesionales: 25, fuentes_conocimiento: 50,
    canales: ["web", "whatsapp", "instagram", "messenger", "calendar"], modulos: true,
  },
};

/** Costo de IA por conversación usado para dimensionar los planes (USD, Sonnet 5.5). */
export const COSTO_IA_USD_POR_CONVERSACION = 0.1;

/**
 * Conversión desde USD y redondeo "comercial" por moneda. Valores aproximados y editables: revisar antes de vender
 * (ARS es volátil). Una moneda que no esté aquí NO puede ofrecer HablaHora (no se mezclan monedas en un total).
 */
const TASAS: Record<string, { tasa: number; paso: number; pasoExcedente: number }> = {
  USD: { tasa: 1, paso: 1, pasoExcedente: 0.05 },
  CLP: { tasa: 950, paso: 1000, pasoExcedente: 50 },
  PEN: { tasa: 3.8, paso: 5, pasoExcedente: 0.5 },
  COP: { tasa: 4200, paso: 5000, pasoExcedente: 500 },
  MXN: { tasa: 18, paso: 10, pasoExcedente: 1 },
  ARS: { tasa: 1100, paso: 1000, pasoExcedente: 50 },
  EUR: { tasa: 0.92, paso: 1, pasoExcedente: 0.05 },
};

const redondear = (valor: number, paso: number) => Math.round(Math.round(valor / paso) * paso * 100) / 100;

export const hablahoraDisponibleEn = (moneda: string | null | undefined): boolean => (moneda ?? "").toUpperCase() in TASAS;

export const esPlanId = (v: unknown): v is PlanId => typeof v === "string" && (PLAN_IDS as readonly string[]).includes(v);
export const esModalidad = (v: unknown): v is Modalidad => typeof v === "string" && (MODALIDADES as readonly string[]).includes(v);

export interface PrecioPlan {
  moneda: string;
  /** Cuota mensual neta. */
  cuota: number;
  /** Implementación única neta. */
  implementacion: number;
  /** Cargo neto por cada conversación sobre el cupo mensual. */
  excedente: number;
}

/** Montos del plan en la moneda dada, o null si la moneda no está soportada. */
export function precioEn(plan: PlanId, moneda: string | null | undefined): PrecioPlan | null {
  const m = (moneda ?? "").toUpperCase();
  const t = TASAS[m];
  if (!t) return null;
  const u = PLANES[plan].usd;
  return {
    moneda: m,
    cuota: redondear(u.cuota * t.tasa, t.paso),
    implementacion: redondear(u.implementacion * t.tasa, t.paso),
    excedente: redondear(u.excedente * t.tasa, t.pasoExcedente),
  };
}

/** Canales del plan que hoy se pueden prometer. */
export const canalesOfrecidos = (plan: PlanId): CanalId[] => PLANES[plan].canales.filter((c) => CANALES[c].disponible);

/**
 * Regla de la modalidad "recomiéndame": con software de agenda propio → automatización (conectar lo que ya usa);
 * sin agenda → HablaHora. La decisión final es del consultor.
 */
export const recomendarModalidad = (tieneAgenda: boolean): "hablahora" | "automatizacion" => (tieneAgenda ? "automatizacion" : "hablahora");

/** Respuesta de la encuesta sobre el asistente de reservas. */
export interface RespuestaAsistente {
  modalidad: Modalidad;
  /** Solo con modalidad "hablahora". */
  plan?: PlanId;
  /** Solo con modalidad "recomiendame". */
  tiene_agenda?: boolean;
}
