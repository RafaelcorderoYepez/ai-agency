import type { Propuesta } from "../tipos";

// Tipos del CRM (tablas public.leads y public.actividades). Las listas deben coincidir
// con los CHECK de supabase/esquema.sql.

export const ETAPAS = ["nuevo", "contactado", "respondio", "reunion", "propuesta_enviada", "ganado", "perdido"] as const;
export type Etapa = (typeof ETAPAS)[number];

export const ORIGENES = ["prospeccion", "diagnostico", "manual"] as const;
export type Origen = (typeof ORIGENES)[number];

export const TIPOS_ACTIVIDAD = ["nota", "whatsapp", "llamada", "email", "reunion", "cambio_etapa", "diagnostico", "importacion"] as const;
export type TipoActividad = (typeof TIPOS_ACTIVIDAD)[number];

/** Actividades que el consultor registra a mano desde la ficha. */
export const TIPOS_MANUALES: TipoActividad[] = ["nota", "llamada", "whatsapp", "email", "reunion"];

/** Contactos que, si el lead está en "nuevo", lo pasan automáticamente a "contactado". */
export const TIPOS_CONTACTO: TipoActividad[] = ["whatsapp", "llamada", "email", "reunion"];

export interface Lead {
  id: string;
  proyecto_id: number;
  created_at: string;
  updated_at: string;
  origen: Origen;
  etapa: Etapa;
  motivo_perdida: string | null;
  clave_dedupe: string;
  nombre_negocio: string;
  contacto_nombre: string | null;
  telefono: string | null;
  whatsapp_probable: boolean | null;
  email: string | null;
  sitio_web: string | null;
  direccion: string | null;
  redes: { instagram?: string; facebook?: string; linkedin?: string };
  score: number | null;
  gancho: string | null;
  datos_prospeccion: {
    rating_google?: number | null;
    total_resenas?: number | null;
    motivo_calificacion?: string;
    fuente?: string;
    /** Nombre original de Google Maps cuando nombre_negocio se limpió (palabras clave tras "|"). */
    nombre_maps?: string;
    /** Última búsqueda de contactos en el sitio web del lead (sugerencias; el correo solo se rellena si estaba vacío). */
    contactos_web?: {
      fecha: string;
      estado: "ok" | "sin_resultados" | "error";
      emails: string[];
      /** Solo dígitos con prefijo de país (como en wa.me). */
      whatsapp: string[];
      redes: { instagram?: string; facebook?: string; linkedin?: string };
      paginas: string[];
    };
  };
  proxima_accion: string | null;
  proxima_accion_fecha: string | null; // YYYY-MM-DD
  valor_estimado: number | null;
  moneda: string | null;
  diagnostico_id: string | null;
  /** Propuesta personalizada del Agente 4.2 (el cliente la hereda por lead_id). */
  propuesta_ia: PropuestaPersonalizada | null;
  propuesta_ia_fecha: string | null;
  /** Último borrador de mensaje de WhatsApp generado con IA (null si nunca se generó). */
  mensaje_ia: BorradorMensaje | null;
  mensaje_ia_fecha: string | null;
}

/** Qué mensaje toca según los contactos de WhatsApp ya registrados del lead. */
export const TIPOS_MENSAJE = ["primer_contacto", "seguimiento_1", "seguimiento_2"] as const;
export type TipoMensaje = (typeof TIPOS_MENSAJE)[number];

/** Borrador de mensaje para el lead: el consultor lo revisa y lo envía a mano (nunca se envía solo). */
export interface BorradorMensaje {
  tipo: TipoMensaje;
  mensaje: string;
  /** Segunda versión, más corta o con otro ángulo (opcional). */
  alternativa: string | null;
  /** Nota interna para el consultor (por qué ese enfoque, qué dato confirmar). No se envía al lead. */
  nota: string | null;
}

/** Misma estructura que la propuesta base del nicho (Agente 4) + una parte solo interna. */
export interface PropuestaPersonalizada extends Propuesta {
  supuestos_resueltos?: { supuesto?: string; resolucion?: string; fuente?: string }[];
  pendientes_confirmar?: string[];
  meta?: { idioma?: "es" | "en"; moneda?: string; web_leida?: boolean; datos_suficientes?: boolean; con_contrato?: boolean; con_diagnostico?: boolean };
}

export interface Actividad {
  id: string;
  lead_id: string;
  created_at: string;
  tipo: TipoActividad;
  descripcion: string | null;
  datos: { desde?: Etapa; hasta?: Etapa; mensaje?: string; [k: string]: unknown };
}

/** Campos que el consultor puede editar desde la ficha (PATCH /api/crm/leads/:id). */
export const CAMPOS_EDITABLES = [
  "etapa",
  "motivo_perdida",
  "nombre_negocio",
  "contacto_nombre",
  "telefono",
  "email",
  "sitio_web",
  "direccion",
  "proxima_accion",
  "proxima_accion_fecha",
  "valor_estimado",
  "moneda",
] as const;
export type CampoEditable = (typeof CAMPOS_EDITABLES)[number];
