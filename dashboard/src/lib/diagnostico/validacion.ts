// Validación del survey. El cliente la usa para habilitar "Siguiente"; el servidor la repite
// (el endpoint es público) y además descarta cualquier opción que no exista en la config.
import { esModalidad, esPlanId, hablahoraDisponibleEn, type RespuestaAsistente } from "../hablahora/planes";
import { en } from "../i18n/en";
import { es } from "../i18n/es";
import { TONOS_MARCA, type ConfigDiagnostico, type DatosCliente, type RespuestasSurvey, type TonoMarca } from "./tipos";

/** Código de error de validación: la interfaz lo traduce con t.errores[codigo]. */
export type CodigoError = keyof typeof es.errores;

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function errorContacto(d: DatosCliente): CodigoError | null {
  if (d.nombre.trim().length < 2) return "nombre";
  if (!EMAIL_RE.test(d.email.trim())) return "email";
  if (d.telefono.replace(/\D/g, "").length < 7) return "telefono";
  return null;
}

export function errorNegocio(r: RespuestasSurvey): CodigoError | null {
  return r.negocio.nombre_negocio.trim().length < 2 ? "negocio" : null;
}

export function errorServicios(r: RespuestasSurvey): CodigoError | null {
  // El asistente HablaHora ("hablahora") y la consulta "recomiéndame" también cuentan como servicio solicitado.
  const pideAsistente = r.asistente?.modalidad === "hablahora" || r.asistente?.modalidad === "recomiendame";
  return !r.solicita_web && !r.solicita_automatizacion && !pideAsistente ? "servicios" : null;
}

const str = (v: unknown, max: number): string => (typeof v === "string" ? v.trim().slice(0, max) : "");
const obj = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
/** Solo se aceptan opciones que existan en la config del proyecto. */
const elegidos = (v: unknown, validos: string[]): string[] => {
  const set = new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
  return validos.filter((o) => set.has(o));
};

/** Limpia el body público y devuelve datos seguros, o un mensaje de error. */
export function sanearEnvio(
  body: unknown,
  config: ConfigDiagnostico,
): { ok: true; datos: DatosCliente; respuestas: RespuestasSurvey } | { ok: false; error: string } {
  const b = obj(body);
  const c = obj(b.datos_cliente);
  const r = obj(b.respuestas_survey);
  const n = obj(r.negocio);

  const datos: DatosCliente = { nombre: str(c.nombre, 120), email: str(c.email, 160).toLowerCase(), telefono: str(c.telefono, 40) };
  const solicitaWeb = r.solicita_web === true;
  const solicitaAuto = r.solicita_automatizacion === true;

  const idioma = r.idioma === "en" ? "en" : "es";
  const respuestas: RespuestasSurvey = {
    idioma,
    negocio: {
      nombre_negocio: str(n.nombre_negocio, 160),
      razon_social: str(n.razon_social, 160),
      direccion: str(n.direccion, 240),
      horario: str(n.horario, 160),
      publico_objetivo: elegidos(n.publico_objetivo, config.paso_2_negocio.opciones_publico_objetivo),
    },
    solicita_web: solicitaWeb,
    solicita_automatizacion: solicitaAuto,
  };

  if (solicitaWeb) {
    const p = obj(r.presencia);
    const f = obj(r.funcionalidades);
    const tieneDominio = p.tiene_dominio === true;
    const tono = TONOS_MARCA.includes(p.tono_marca as TonoMarca) ? (p.tono_marca as TonoMarca) : "";
    respuestas.presencia = {
      tiene_dominio: tieneDominio,
      dominio: tieneDominio ? str(p.dominio, 120) : "",
      correo_corporativo: str(p.correo_corporativo, 160),
      tono_marca: tono,
      paleta_colores: str(p.paleta_colores, 160),
    };
    respuestas.especialidades = elegidos(r.especialidades, config.paso_4_especialidades.opciones);
    const cf = config.paso_5_funcionalidades;
    respuestas.funcionalidades = {
      addons_web: elegidos(f.addons_web, cf.addons_web.map((i) => i.nombre)),
      pasarelas_pago: elegidos(f.pasarelas_pago, cf.pasarelas_pago),
      modulos_ia: elegidos(f.modulos_ia, cf.modulos_ia.map((i) => i.nombre)),
    };
  }
  if (solicitaAuto) {
    respuestas.procesos_operativos = elegidos(
      r.procesos_operativos,
      config.paso_6_automatizacion.procesos_operativos.map((i) => i.nombre),
    );
  }

  // Asistente de reservas: solo ids del catálogo; ningún monto viene del cliente (se recalcula en detalleInicial).
  const a = obj(r.asistente);
  if (esModalidad(a.modalidad)) {
    let asistente: RespuestaAsistente = { modalidad: a.modalidad };
    if (a.modalidad === "hablahora") {
      asistente =
        esPlanId(a.plan) && hablahoraDisponibleEn(config.branding.moneda)
          ? { modalidad: "hablahora", plan: a.plan }
          : { modalidad: "recomiendame" };
    }
    if (asistente.modalidad === "recomiendame" && typeof a.tiene_agenda === "boolean") asistente.tiene_agenda = a.tiene_agenda;
    respuestas.asistente = asistente;
  }

  const codigo = errorContacto(datos) ?? errorNegocio(respuestas) ?? errorServicios(respuestas);
  return codigo ? { ok: false, error: (idioma === "en" ? en : es).errores[codigo] } : { ok: true, datos, respuestas };
}
