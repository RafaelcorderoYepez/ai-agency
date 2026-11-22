import { esAdmin, NO_AUTORIZADO } from "@/lib/servidor/admin";
import type { NextRequest } from "next/server";
import { ejecutablePorId } from "@/lib/agentes";
import { postJson, webhookDe } from "@/lib/servidor/n8n";

// POST /api/agentes/:numero { proyecto_id, forzar? } (numero: 1-5 o un sub-agente como 5.2) → ejecuta el agente vía su webhook de n8n.
// El navegador nunca llama a n8n directamente: así no hay problemas de CORS ni URLs expuestas.
export async function POST(request: NextRequest, ctx: RouteContext<"/api/agentes/[agente]">) {
  if (!(await esAdmin())) return NO_AUTORIZADO();
  const { agente } = await ctx.params;
  const info = ejecutablePorId(agente);
  if (!info) return Response.json({ ok: false, error: `Agente "${agente}" no existe (usa 1 a 5 o 5.2).` }, { status: 404 });

  let body: { proyecto_id?: unknown; forzar?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "Body JSON inválido" }, { status: 400 });
  }
  const proyectoId = Number(body.proyecto_id);
  if (!Number.isInteger(proyectoId) || proyectoId <= 0) {
    return Response.json({ ok: false, error: "Falta proyecto_id" }, { status: 400 });
  }

  const payload: Record<string, unknown> = { proyecto_id: proyectoId };
  if (body.forzar === true) payload.forzar = true;
  if (info.numero === 3) payload.fuente = "places"; // Apify queda para la fase 2

  const url = webhookDe(info.numero);
  try {
    const { status, texto } = await postJson(url, payload);
    let datos: Record<string, unknown>;
    try {
      datos = JSON.parse(texto);
    } catch {
      datos = { ok: false, error: texto.slice(0, 300) || `n8n respondió ${status} sin cuerpo` };
    }
    if (status === 404 && !("ok" in datos)) {
      datos = { ok: false, error: `El webhook de ${info.nombre} no está activo en n8n (¿flujo publicado?).` };
    }
    return Response.json(datos, { status: status || 502 });
  } catch (e) {
    const err = e as NodeJS.ErrnoException;
    const mensaje =
      err.code === "ECONNREFUSED"
        ? "No se pudo conectar con n8n. ¿Está corriendo? (docker compose up -d en la raíz del proyecto)"
        : `Error llamando a n8n: ${err.message}`;
    return Response.json({ ok: false, error: mensaje }, { status: 502 });
  }
}
