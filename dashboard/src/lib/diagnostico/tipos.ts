// Tipos de la Herramienta de Diagnóstico y Preventa.
// `config_diagnostico` (tabla Proyectos) la genera el Agente 5.2; `diagnosticos_clientes` guarda cada survey.
import type { PlanId, RespuestaAsistente } from "../hablahora/planes";

export interface ItemConPrecio {
  nombre: string;
  /** Qué incluye, en una frase (columna "Detalle" de la propuesta). Configs antiguas pueden no traerla. */
  descripcion?: string;
  precio_base: number;
}

export interface ConfigDiagnostico {
  branding: {
    titulo_header: string;
    subtitulo_header: string;
    aviso_legal_pie: string;
    /** Código ISO 4217 (CLP, PEN, USD…). */
    moneda: string;
  };
  paso_2_negocio: {
    etiqueta_nombre_negocio: string;
    placeholder_direccion: string;
    opciones_publico_objetivo: string[];
  };
  paso_3_presencia: { hint_paleta_colores: string };
  paso_4_especialidades: { titulo_paso: string; opciones: string[] };
  paso_5_funcionalidades: {
    addons_web: ItemConPrecio[];
    pasarelas_pago: string[];
    modulos_ia: ItemConPrecio[];
  };
  paso_6_automatizacion: { procesos_operativos: ItemConPrecio[] };
  precios_base: {
    sitio_web_core: number;
    automatizacion_base: number;
    condiciones_pago_default: string;
  };
}

/** Respuesta de GET /api/diagnostico/:proyectoId/config. */
export interface RespuestaConfig {
  proyecto_id: number;
  nicho_objetivo: string | null;
  /** Español: idioma canónico. Las respuestas siempre guardan los nombres de opción en español. */
  config: ConfigDiagnostico;
  /** Misma config con los textos en inglés (de traduccion_en; lo que falte queda en español). Precios idénticos. */
  config_en: ConfigDiagnostico;
  /** false si config_diagnostico no trae traduccion_en (configs generadas antes del soporte bilingüe). */
  tiene_en: boolean;
  /** true si el proyecto aún no tiene config_diagnostico y se usa la genérica. */
  es_generica: boolean;
  /** Solo con enlace del CRM (`?lead=`): negocio y primer nombre del lead para personalizar la bienvenida. */
  invitado?: { negocio: string; nombre: string | null } | null;
  /** Marca pública de la agencia para la cabecera del survey (Configuración). */
  agencia?: { nombre_comercial: string | null; lema: string | null; logo: string | null; logo_oscuro?: string | null; web: string | null };
}

export type TonoMarca = "Tradicional" | "Moderno" | "Cálido";
export const TONOS_MARCA: TonoMarca[] = ["Tradicional", "Moderno", "Cálido"];

export interface DatosCliente {
  nombre: string;
  email: string;
  telefono: string;
}

/** Cómo llegó la respuesta (lo fija el servidor, nunca el navegador). */
export const CANALES_ENTRADA = ["enlace_crm", "anonimo_reconocido", "anonimo_nuevo"] as const;
export type CanalEntrada = (typeof CANALES_ENTRADA)[number];

export interface RespuestasSurvey {
  /** enlace_crm: abrió el `?lead=` del CRM · anonimo_reconocido: sin enlace, pero coincide con un lead (teléfono, correo o negocio) · anonimo_nuevo: lead nuevo. */
  canal?: CanalEntrada;
  /** Idioma en que el cliente respondió (los documentos salen por defecto en ese idioma). */
  idioma?: "es" | "en";
  negocio: {
    nombre_negocio: string;
    razon_social: string;
    direccion: string;
    horario: string;
    publico_objetivo: string[];
  };
  solicita_web: boolean;
  /** Pasos 3-5: solo si solicita_web. */
  presencia?: {
    tiene_dominio: boolean;
    dominio: string;
    correo_corporativo: string;
    tono_marca: TonoMarca | "";
    paleta_colores: string;
  };
  especialidades?: string[];
  funcionalidades?: {
    addons_web: string[];
    pasarelas_pago: string[];
    modulos_ia: string[];
  };
  solicita_automatizacion: boolean;
  procesos_operativos?: string[];
  /** Asistente de reservas HablaHora (catálogo en lib/hablahora/planes.ts). Ausente en encuestas antiguas. */
  asistente?: RespuestaAsistente;
  /** Desglose editable por el consultor (precio_calculado = total de este desglose). */
  precio_detalle?: PrecioDetalle;
}

export interface LineaPrecio {
  id: string;
  concepto: string;
  /** web | ia | automatizacion | otro: agrupa el desglose en la propuesta. */
  categoria: "web" | "ia" | "automatizacion" | "asistente" | "otro";
  monto: number;
}

/** Suscripción mensual de HablaHora: se cobra aparte del total único (no entra en `precio_calculado`). Montos netos. */
export interface CuotaMensual {
  plan: PlanId;
  concepto: string;
  cuota: number;
  conversaciones_incluidas: number;
  excedente_por_conversacion: number;
}

export interface PrecioDetalle {
  lineas: LineaPrecio[];
  descuento_pct: number;
  /** Solo con asistente HablaHora. El descuento_pct NO se aplica a la cuota. */
  cuota_mensual?: CuotaMensual;
}

// Debe coincidir con el CHECK diagnosticos_clientes_estado_check (supabase/esquema.sql).
// "cerrado" es el estado final antiguo: se conserva para las filas que ya lo tengan.
export const ESTADOS_DIAGNOSTICO = ["nuevo", "en_revision", "propuesta_enviada", "ganado", "perdido", "cerrado"] as const;
export type EstadoDiagnostico = (typeof ESTADOS_DIAGNOSTICO)[number];

export const ETIQUETA_ESTADO: Record<EstadoDiagnostico, string> = {
  nuevo: "Nuevo",
  en_revision: "En revisión",
  propuesta_enviada: "Propuesta enviada",
  ganado: "Ganado",
  perdido: "Perdido",
  cerrado: "Cerrado",
};

/** Fila de public.diagnosticos_clientes. */
export interface Diagnostico {
  id: string;
  proyecto_id: number;
  created_at: string;
  updated_at: string | null;
  estado: EstadoDiagnostico;
  datos_cliente: DatosCliente;
  respuestas_survey: RespuestasSurvey;
  precio_calculado: number | null;
  moneda: string | null;
  condiciones_pago: string | null;
  notas_consultor: string | null;
  propuesta_md: string | null;
  prd_md: string | null;
  trd_md: string | null;
  ux_ui_md: string | null;
  dev_notes_md: string | null;
}

export const COLUMNAS_DOCUMENTOS = ["propuesta_md", "prd_md", "trd_md", "ux_ui_md", "dev_notes_md"] as const;
export type ColumnaDocumento = (typeof COLUMNAS_DOCUMENTOS)[number];
