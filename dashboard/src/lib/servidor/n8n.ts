import "server-only";
import http from "node:http";
import https from "node:https";
import type { IdAgente } from "../agentes";

// Webhooks de producción de n8n (uno por agente). Configurables en .env.local;
// por defecto apuntan al n8n local de docker-compose.
const POR_DEFECTO: Record<IdAgente, string> = {
  1: "http://localhost:5678/webhook/agente-investigador",
  2: "http://localhost:5678/webhook/agente-marketing",
  3: "http://localhost:5678/webhook/agente-prospectador",
  4: "http://localhost:5678/webhook/agente-comercial",
  5: "http://localhost:5678/webhook/agente-constructor",
  "5.2": "http://localhost:5678/webhook/agente-diagnostico",
};

/** Agente 4.2 (propuesta personalizada): trabaja por lead, no por proyecto, así que va aparte de webhookDe(). */
export const WEBHOOK_PROPUESTA_PERSONALIZADA =
  process.env.N8N_WEBHOOK_AGENTE_4_2 || "http://localhost:5678/webhook/agente-propuesta-personalizada";

/** Aviso al consultor (flujo n8n opcional) cuando se generó una propuesta automática. */
export const WEBHOOK_AVISO_PROPUESTA = process.env.N8N_WEBHOOK_AVISO_PROPUESTA || "http://localhost:5678/webhook/aviso-propuesta";

/** Agente 5.3 (constructor por cliente): trabaja por cliente, no por proyecto. */
export const WEBHOOK_CONSTRUCTOR_CLIENTE =
  process.env.N8N_WEBHOOK_AGENTE_5_3 || "http://localhost:5678/webhook/agente-constructor-cliente";

export function webhookDe(n: IdAgente): string {
  // "5.2" → N8N_WEBHOOK_AGENTE_5_2
  return process.env[`N8N_WEBHOOK_AGENTE_${String(n).replace(".", "_")}`] || POR_DEFECTO[n];
}

// El Agente 5 tarda ~3 min. fetch() de Node corta a los 300 s esperando cabeceras,
// así que se usa node:http con un límite propio más holgado.
const LIMITE_MS = 10 * 60 * 1000;

export function postJson(url: string, cuerpo: unknown, cabeceras: Record<string, string> = {}): Promise<{ status: number; texto: string }> {
  return new Promise((resolve, reject) => {
    const destino = new URL(url);
    const datos = Buffer.from(JSON.stringify(cuerpo));
    const req = (destino.protocol === "https:" ? https : http).request(
      destino,
      {
        method: "POST",
        headers: { ...cabeceras, "Content-Type": "application/json", "Content-Length": datos.length },
        timeout: LIMITE_MS,
      },
      (res) => {
        const trozos: Buffer[] = [];
        res.on("data", (t: Buffer) => trozos.push(t));
        res.on("end", () => resolve({ status: res.statusCode ?? 0, texto: Buffer.concat(trozos).toString("utf8") }));
        res.on("error", reject);
      },
    );
    req.on("timeout", () => req.destroy(new Error(`n8n no respondió en ${LIMITE_MS / 60000} minutos`)));
    req.on("error", reject);
    req.end(datos);
  });
}
