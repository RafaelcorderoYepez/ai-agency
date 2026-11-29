import "server-only";
import type { Lead } from "../crm/tipos";
import { registrarActividad } from "./crm";
import { postJson, WEBHOOK_AVISO_PROPUESTA, WEBHOOK_PROPUESTA_PERSONALIZADA } from "./n8n";

const HORA_MS = 60 * 60 * 1000;
const MAX_HORA_DEFECTO = 10;

// Ventana deslizante en memoria (se pierde al reiniciar, suficiente como freno de costes).
const generaciones: number[] = [];
// Leads cuya propuesta se está generando ahora: evita doble coste si el mismo lead envía la encuesta
// dos veces seguidas (el 409 del flujo solo protege cuando la primera ya guardó).
const enCurso = new Set<string>();

/** Máximo de generaciones por hora: PROPUESTA_AUTO_MAX_HORA, entero entre 1 y 100 (por defecto 10). */
export function maxPorHora(valor: string | undefined = process.env.PROPUESTA_AUTO_MAX_HORA): number {
  const n = Number(valor?.trim());
  return Number.isInteger(n) && n >= 1 && n <= 100 ? n : MAX_HORA_DEFECTO;
}

/** Reserva un hueco en la ventana de 1 h; false si el tope ya está alcanzado. */
export function reservarHueco(max: number, ahora: number = Date.now(), ventana: number[] = generaciones): boolean {
  while (ventana.length && ahora - ventana[0] >= HORA_MS) ventana.shift();
  if (ventana.length >= max) return false;
  ventana.push(ahora);
  return true;
}

async function nota(leadId: string, texto: string): Promise<void> {
  await registrarActividad(leadId, "nota", texto, { automatica: true });
}

/**
 * Genera la propuesta personalizada (agente 4.2) tras un diagnóstico. Nunca lanza: corre después de
 * responder al visitante y un fallo aquí no debe afectarle. Sin datos personales en los logs.
 */
export async function generarPropuestaAutomatica(lead: Lead): Promise<void> {
  let reservado = false;
  try {
    if (process.env.PROPUESTA_AUTO?.trim() === "0") return;
    // La encuesta es pública: solo gasta IA con prospectos que ya estaban en el CRM, no con leads
    // que ella misma crea (un bot podría enviar diagnósticos falsos para consumir cupo).
    if (lead.origen === "diagnostico") return;
    if (lead.propuesta_ia || lead.etapa === "perdido") return;
    if (enCurso.has(lead.id)) return;
    enCurso.add(lead.id);
    reservado = true;
    if (!reservarHueco(maxPorHora())) {
      await nota(lead.id, "Propuesta automática omitida por el límite por hora; puedes generarla a mano.");
      return;
    }

    let motivo: string | null = null;
    try {
      const res = await postJson(WEBHOOK_PROPUESTA_PERSONALIZADA, { lead_id: lead.id });
      // 409: ya tiene propuesta o su etapa no lo permite; no es un error.
      if (res.status === 409) return;
      let ok = false;
      try {
        ok = (JSON.parse(res.texto) as { ok?: unknown } | null)?.ok === true;
      } catch {
        /* respuesta ilegible: se trata como fallo */
      }
      if (res.status !== 200 || !ok) motivo = `respuesta ${res.status}`;
    } catch (e) {
      motivo = (e as Error).message;
    }

    if (motivo !== null) {
      const corto = motivo.replace(/\s+/g, " ").trim().slice(0, 200);
      await nota(lead.id, `No se pudo generar la propuesta automáticamente (${corto}). Puedes generarla a mano desde la ficha.`);
      return;
    }

    await nota(lead.id, "Propuesta personalizada generada automáticamente a partir del diagnóstico. Revísala y ajústala antes de enviarla.");
    try {
      const aviso = await postJson(WEBHOOK_AVISO_PROPUESTA, { lead_id: lead.id, negocio: lead.nombre_negocio.slice(0, 150) });
      // postJson no lanza por códigos HTTP: un 404 (flujo no importado) o 500 solo se deja en el log.
      if (aviso.status < 200 || aviso.status > 299) console.warn("Propuesta automática: aviso respondió", aviso.status, lead.id);
    } catch (e) {
      // El flujo de aviso es opcional (puede no estar importado): un fallo no es fatal, solo se deja rastro.
      console.warn("Propuesta automática: aviso no enviado", lead.id, (e as Error).message.slice(0, 200));
    }
  } catch (e) {
    console.error("Propuesta automática: fallo", lead.id, (e as Error).message.slice(0, 200));
  } finally {
    if (reservado) enCurso.delete(lead.id);
  }
}
