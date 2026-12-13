import "server-only";
import { postJson } from "./n8n";

// Cliente del motor de agentes (motor-claude/): una generación con el Claude Agent SDK.
// El dashboard lo llama directo cuando no hace falta orquestar en n8n (p. ej. borradores de mensaje).

const MAX_MENSAJE = 20_000;

/** Error legible del motor; `estado` es el HTTP que debe devolver la ruta. */
export class ErrorMotor extends Error {
  constructor(
    mensaje: string,
    readonly estado: number,
  ) {
    super(mensaje);
  }
}

export interface RespuestaMotor {
  output: string;
  modelo: string;
  credencial: string;
  costo_usd: number;
}

export async function ejecutarMotor(p: { prompt: string; mensaje: string; max_tokens?: number; /** Para mensajes largos a propósito (p. ej. una landing completa). */ max_mensaje?: number }): Promise<RespuestaMotor> {
  // Se leen en cada llamada: así un cambio en .env.local no exige conocer el orden de arranque.
  const token = process.env.MOTOR_CLAUDE_TOKEN?.trim();
  if (!token) throw new ErrorMotor("Falta MOTOR_CLAUDE_TOKEN en dashboard/.env.local", 502);
  const limite = p.max_mensaje ?? MAX_MENSAJE;
  if (p.mensaje.length > limite) throw new ErrorMotor(`El mensaje al motor supera ${limite} caracteres`, 400);
  const base = (process.env.MOTOR_CLAUDE_URL?.trim() || "http://127.0.0.1:3200").replace(/\/+$/, "");

  let status: number;
  let texto: string;
  try {
    ({ status, texto } = await postJson(
      `${base}/ejecutar`,
      { prompt: p.prompt, mensaje: p.mensaje, max_tokens: p.max_tokens },
      { Authorization: `Bearer ${token}` },
    ));
  } catch (e) {
    const err = e as NodeJS.ErrnoException;
    throw new ErrorMotor(
      err.code === "ECONNREFUSED"
        ? "No se pudo conectar con el motor de agentes. ¿Está corriendo el motor de agentes? (cd motor-claude && npm run dev)"
        : `Error llamando al motor de agentes: ${err.message}`,
      502,
    );
  }

  let datos: Partial<RespuestaMotor> & { error?: string };
  try {
    datos = JSON.parse(texto);
  } catch {
    throw new ErrorMotor(`El motor respondió algo ilegible (HTTP ${status})`, 502);
  }
  if (status !== 200) {
    // 429 (límite de uso) se conserva para que la interfaz lo distinga; el resto es un fallo del motor.
    throw new ErrorMotor(datos.error?.slice(0, 300) || `El motor respondió HTTP ${status}`, status === 429 ? 429 : 502);
  }
  if (typeof datos.output !== "string") throw new ErrorMotor("El motor no devolvió texto", 502);
  return { output: datos.output, modelo: datos.modelo ?? "", credencial: datos.credencial ?? "", costo_usd: datos.costo_usd ?? 0 };
}
