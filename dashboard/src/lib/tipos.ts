// Tipos de la tabla Proyectos y de la salida de cada agente.
import type { ConfigDiagnostico } from "./diagnostico/tipos";
import type { PlanId } from "./hablahora/planes";

// Todo es opcional: la salida la genera un LLM y los proyectos antiguos tienen esquemas previos.

export type Estado =
  | "pendiente"
  | "research_listo"
  | "copy_listo"
  | "leads_listos"
  | "propuesta_lista"
  | "construido";

export type ColumnaOutput =
  | "output_research"
  | "output_copy"
  | "output_leads"
  | "output_propuesta"
  | "output_construccion";

export interface ProyectoResumen {
  id: number;
  created_at: string;
  nicho_objetivo: string | null;
  estado: Estado | null;
}

export interface Proyecto extends ProyectoResumen {
  output_research: Research | null;
  output_copy: Copy | null;
  output_leads: Leads | null;
  output_propuesta: Propuesta | null;
  output_construccion: Construccion | null;
  /** Agente 5.2: parametriza la app /diagnostico/[id] (salida de LLM: puede venir incompleta). */
  config_diagnostico: Partial<ConfigDiagnostico> | null;
}

// ---------- Agente 1: Investigador ----------
export interface Research {
  resumen_mercado?: string;
  cliente_ideal?: {
    tipo_negocio?: string;
    ubicacion_o_alcance?: string;
    moneda?: { codigo_iso?: string; simbolo?: string; nota?: string };
    tomador_decision?: string;
    tamano_estimado?: string;
    busqueda?: { google_maps?: string[]; zonas?: string[]; linkedin_cargos?: string[] };
    senales_de_compra?: string[];
    /** Esquema antiguo (proyectos investigados antes de separar búsqueda y señales). */
    palabras_clave_busqueda?: string[];
  };
  dolores_principales?: { dolor?: string; impacto_economico?: string; angulo_venta?: string }[];
  competidores_analizados?: { nombre?: string; fortaleza?: string; debilidad_o_brecha?: string }[];
  oferta_sugerida?: string;
}

// ---------- Agente 2: Marketing ----------
export interface Copy {
  landing_page?: {
    titular_principal?: string;
    subtitular?: string;
    bullets_beneficios?: string[];
    llamado_a_la_accion?: string;
  };
  secuencia_cold_email?: { dia?: number; asunto?: string; cuerpo?: string }[];
  mensaje_whatsapp_linkedin?: { primer_contacto?: string; respuesta_si_pide_info?: string };
  anuncios_meta_google?: {
    plataforma?: string;
    gancho_visual?: string;
    copy_principal?: string;
    titulo_anuncio?: string;
    titulares?: string[];
    descripciones?: string[];
  }[];
}

// ---------- Agente 3: Prospectador ----------
export interface Lead {
  nombre_negocio?: string;
  telefono?: string | null;
  email?: string | null;
  sitio_web?: string | null;
  direccion_zona?: string;
  rating_google?: number | null;
  total_resenas?: number | null;
  fuente?: string;
  score_calificacion?: number;
  motivo_calificacion?: string;
  gancho_personalizado?: string;
}

export interface Leads {
  total_analizados?: number;
  total_calificados?: number;
  leads_calificados?: Lead[];
  parametros_busqueda?: {
    fuente?: string;
    busquedas?: string[];
    total_encontrados?: number;
    /** Nombre anterior de total_encontrados (primeras ejecuciones del Agente 3). */
    total_crudos?: number;
    descartados_sin_contacto?: number;
    enviados_al_agente?: number;
    avisos?: string[];
  };
}

// ---------- Agente 4: Comercial ----------
export interface Propuesta {
  titulo_propuesta?: string;
  diagnostico_situacion_actual?: string;
  solucion_propuesta?: {
    nombre_sistema?: string;
    entregables_clave?: { modulo?: string; que_incluye?: string; impacto_esperado?: string }[];
    lo_que_no_incluye?: string[];
  };
  estructura_piloto?: {
    duracion?: string;
    fases_implementacion?: { semana?: string; hito?: string }[];
    kpis_exito?: string[];
  };
  inversion_y_precios?: {
    moneda?: string;
    opcion_1_piloto?: {
      nombre?: string;
      setup_inicial?: string;
      mensualidad_o_variable?: string;
      justificacion_roi?: string;
    };
    opcion_2_escala?: { nombre?: string; condiciones?: string };
    garantia_o_reversion_riesgo?: string;
    /** Solo en la propuesta personalizada (Agente 4.2): inversión desglosada, montos netos. */
    desglose?: { bloque?: string; concepto?: string; detalle?: string; monto?: number }[];
    descuento_pct?: number;
    /** Solo plan y nota de valor: los montos salen siempre del catálogo (lib/hablahora/planes.ts), nunca del agente. */
    suscripcion_mensual?: { plan: PlanId; nota?: string };
  };
  manejo_objeciones?: { objecion?: string; respuesta_comercial?: string }[];
  proximos_pasos?: string[];
  /** Solo para el equipo de ventas: nunca se envía al cliente. */
  notas_internas?: string[];
}

// ---------- Agente 5: Constructor ----------
export interface Construccion {
  resumen_construccion?: { activos_generados?: string[]; instrucciones_despliegue?: string };
  landing_html?: string;
  n8n_workflow_json?: {
    name?: string;
    nodes?: { name?: string; type?: string }[];
    connections?: Record<string, unknown>;
    settings?: Record<string, unknown>;
  };
  control_calidad?: { avisos?: string[]; html_caracteres?: number; nodos_flujo?: number };
}

/** Respuesta de los webhooks de n8n (todos los flujos usan este formato). */
export interface RespuestaAgente {
  ok: boolean;
  error?: string;
  estado?: Estado;
  [clave: string]: unknown;
}
