// Motor de agentes de Malla AI. n8n llama POST /ejecutar en lugar de los nodos "AI Agent" + "Anthropic
// Chat Model": la orquestación (validar → leer → agente → parsear → guardar) sigue en n8n; aquí solo se
// ejecuta una generación con el Claude Agent SDK.
//
//   POST /ejecutar   Authorization: Bearer $MOTOR_CLAUDE_TOKEN
//     { prompt: "05_3_constructor_cliente", mensaje: "…", max_tokens: 20000, herramientas?: ["tavily"], max_turnos?: 10 }
//     → 200 { output, modelo, credencial, costo_usd, turnos, duracion_ms }   (output = mismo campo que daba el AI Agent)
//     → 400/401/404 { error } · 429 { error } (límite de uso) · 502 { error }
//   GET  /salud → { ok, modo, credencial }
//
// El prompt de sistema se lee en cada llamada de prompts/<prompt>.md (fuente de verdad, sin copias).
import { mkdtempSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { query, type Options } from "@anthropic-ai/claude-agent-sdk";
import { config as cargarEnv } from "dotenv";
import { prepararCredencial } from "./credenciales.ts";
import { HERRAMIENTA_TAVILY, SERVIDOR_TAVILY, servidorTavily } from "./tavily.ts";

const aqui = dirname(fileURLToPath(import.meta.url));
const RAIZ = resolve(aqui, "../..");
// .env del repo (Tavily, token del motor, MODO_CLAUDE) y, en producción, .env.produccion (ANTHROPIC_API_KEY).
// Las variables ya definidas en el entorno (p. ej. las del contenedor) tienen prioridad.
cargarEnv({ path: join(RAIZ, ".env"), quiet: true });
if ((process.env.MODO_CLAUDE ?? "").trim().toLowerCase() === "produccion") cargarEnv({ path: join(RAIZ, ".env.produccion"), quiet: true });

const PUERTO = Number(process.env.MOTOR_CLAUDE_PUERTO || 3200);
const HOST = process.env.MOTOR_CLAUDE_HOST || "0.0.0.0"; // n8n (Docker) llega por host.docker.internal
const TOKEN = process.env.MOTOR_CLAUDE_TOKEN?.trim();
const MODELO = process.env.MODELO_CLAUDE?.trim() || "claude-sonnet-5-5";
const PROMPTS = process.env.MOTOR_CLAUDE_PROMPTS || join(RAIZ, "prompts");
const ID_PROMPT = /^\d{2}(?:_\d+)?_[a-z0-9_]+$/; // "05_3_constructor_cliente" (evita rutas arbitrarias)

if (!TOKEN || TOKEN.length < 16) {
  console.error("Falta MOTOR_CLAUDE_TOKEN (mínimo 16 caracteres) en .env: n8n lo envía como Bearer.");
  process.exit(1);
}
let credencial: ReturnType<typeof prepararCredencial>;
try {
  credencial = prepararCredencial();
} catch (e) {
  console.error(`No se puede arrancar el motor: ${(e as Error).message}`);
  process.exit(1);
}
// Carpeta de trabajo vacía: el agente no tiene herramientas de archivos, pero así nunca ve el repo.
const CARPETA = mkdtempSync(join(tmpdir(), "motor-claude-"));

interface Peticion {
  prompt: string;
  mensaje: string;
  max_tokens?: number;
  herramientas?: string[];
  max_turnos?: number;
}

class ErrorHttp extends Error {
  constructor(readonly estado: number, mensaje: string) {
    super(mensaje);
  }
}

async function leerJson(req: IncomingMessage): Promise<unknown> {
  const partes: Buffer[] = [];
  let total = 0;
  for await (const p of req) {
    total += (p as Buffer).length;
    if (total > 5_000_000) throw new ErrorHttp(413, "Cuerpo demasiado grande (máx. 5 MB).");
    partes.push(p as Buffer);
  }
  try {
    return JSON.parse(Buffer.concat(partes).toString("utf8"));
  } catch {
    throw new ErrorHttp(400, "Body JSON inválido.");
  }
}

function validar(b: unknown): Peticion {
  const p = b as Partial<Peticion> | null;
  if (!p || typeof p.prompt !== "string" || !ID_PROMPT.test(p.prompt)) throw new ErrorHttp(400, 'Falta "prompt" válido (ej. "05_3_constructor_cliente").');
  if (typeof p.mensaje !== "string" || !p.mensaje.trim()) throw new ErrorHttp(400, 'Falta "mensaje".');
  const herramientas = Array.isArray(p.herramientas) ? p.herramientas : [];
  if (herramientas.some((h) => h !== "tavily")) throw new ErrorHttp(400, 'Herramienta desconocida: solo se admite "tavily".');
  const max = p.max_tokens == null ? 8000 : Number(p.max_tokens);
  if (!Number.isInteger(max) || max < 1 || max > 64_000) throw new ErrorHttp(400, '"max_tokens" debe ser un entero entre 1 y 64000.');
  return { prompt: p.prompt, mensaje: p.mensaje, max_tokens: max, herramientas, max_turnos: p.max_turnos };
}

async function ejecutar(p: Peticion) {
  let sistema: string;
  try {
    sistema = await readFile(join(PROMPTS, `${p.prompt}.md`), "utf8");
  } catch {
    throw new ErrorHttp(404, `No existe prompts/${p.prompt}.md`);
  }
  const conTavily = p.herramientas!.includes("tavily");
  const opciones: Options = {
    model: MODELO,
    systemPrompt: sistema,
    tools: [], // sin Read/Write/Bash: los mensajes llevan texto de visitantes de la encuesta
    allowedTools: conTavily ? [HERRAMIENTA_TAVILY] : [],
    mcpServers: conTavily ? { [SERVIDOR_TAVILY]: servidorTavily() } : {},
    strictMcpConfig: true,
    settingSources: [], // ni CLAUDE.md, ni settings, ni skills del usuario o del repo
    persistSession: false,
    permissionMode: "dontAsk",
    maxTurns: p.max_turnos ?? (conTavily ? 10 : 1),
    cwd: CARPETA,
    // Mismo tope de salida que tenía cada nodo "Anthropic Chat Model" (8k–20k).
    env: { ...credencial.entorno, CLAUDE_CODE_MAX_OUTPUT_TOKENS: String(p.max_tokens) },
  };

  const inicio = Date.now();
  let fuente = "desconocida";
  let modelo = MODELO;
  const textos: string[] = []; // texto de cada mensaje del modelo, en orden
  for await (const m of query({ prompt: p.mensaje, options: opciones })) {
    if (m.type === "system" && m.subtype === "init") {
      fuente = m.apiKeySource;
      modelo = m.model;
    } else if (m.type === "assistant") {
      // Diagnóstico: un mensaje cortado por el tope de salida (stop_reason "max_tokens") hace que el SDK continúe en otro turno.
      const largo = m.message.content.reduce((n: number, b: { type: string; text?: string }) => n + (b.type === "text" ? (b.text?.length ?? 0) : 0), 0);
      console.log(`[${new Date().toISOString()}] ${p.prompt} · mensaje del modelo · stop_reason=${m.message.stop_reason} · ${largo} caracteres de texto`);
      textos.push(m.message.content.map((b: { type: string; text?: string }) => (b.type === "text" ? (b.text ?? "") : "")).join(""));
    } else if (m.type === "result") {
      const base = { modelo, credencial: fuente, costo_usd: m.total_cost_usd, turnos: m.num_turns, duracion_ms: Date.now() - inicio };
      if (m.subtype === "success" && !m.is_error) {
        // Sin herramientas, una salida larga que choca con el tope (CLAUDE_CODE_MAX_OUTPUT_TOKENS) la continúa el SDK en otro
        // turno y `result` trae SOLO el último trozo (la landing llegaba sin su principio). Se unen todos los mensajes.
        const partes = textos.filter((t) => t.length > 0);
        const output = !conTavily && m.num_turns > 1 && partes.length > 1 ? partes.join("") : m.result;
        return { output, ...base };
      }
      const detalle = m.subtype === "success" ? m.result : m.errors.join(" | ") || m.subtype;
      const estadoApi = "api_error_status" in m ? m.api_error_status : null;
      const limite = /rate.?limit|usage limit|limit reached|429/i.test(detalle) || estadoApi === 429;
      throw new ErrorHttp(limite ? 429 : 502, `${m.subtype}: ${detalle}`.slice(0, 1000));
    }
  }
  throw new ErrorHttp(502, "El SDK terminó sin mensaje de resultado.");
}

function responder(res: ServerResponse, estado: number, cuerpo: unknown) {
  res.writeHead(estado, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(cuerpo));
}

const servidor = createServer(async (req, res) => {
  try {
    if (req.method === "GET" && req.url === "/salud") {
      return responder(res, 200, { ok: true, modo: credencial.modo, credencial: credencial.descripcion, modelo: MODELO });
    }
    if (req.method !== "POST" || req.url !== "/ejecutar") return responder(res, 404, { error: "Ruta no encontrada." });
    if (req.headers.authorization !== `Bearer ${TOKEN}`) return responder(res, 401, { error: "No autorizado." });
    const p = validar(await leerJson(req));
    const r = await ejecutar(p);
    console.log(`[${new Date().toISOString()}] ${p.prompt} → ok · ${r.modelo} · credencial=${r.credencial} · $${r.costo_usd?.toFixed(4)} · ${r.turnos} turno(s) · ${(r.duracion_ms / 1000).toFixed(1)} s`);
    responder(res, 200, r);
  } catch (e) {
    const estado = e instanceof ErrorHttp ? e.estado : 502;
    const mensaje = (e as Error).message;
    console.error(`[${new Date().toISOString()}] error ${estado}: ${mensaje.slice(0, 300)}`);
    if (!res.headersSent) responder(res, estado, { error: mensaje });
  }
});
// Los agentes largos (5 y 5.3) tardan varios minutos: sin límite de tiempo por petición.
servidor.requestTimeout = 0;
servidor.headersTimeout = 0;
servidor.on("error", (e: NodeJS.ErrnoException) => {
  console.error(e.code === "EADDRINUSE" ? `El puerto ${PUERTO} ya está en uso: ¿hay otro motor-claude corriendo?` : `Error del servidor: ${e.message}`);
  process.exit(1);
});
servidor.listen(PUERTO, HOST, () => {
  console.log(`motor-claude escuchando en http://${HOST}:${PUERTO} · modo=${credencial.modo} · credencial=${credencial.descripcion} · modelo=${MODELO}`);
});
