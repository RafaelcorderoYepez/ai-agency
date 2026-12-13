import type { NextRequest } from "next/server";
import { esAdmin, NO_AUTORIZADO } from "@/lib/servidor/admin";
import { UUID } from "@/lib/servidor/clientes";
import { asegurarFotosCliente } from "@/lib/servidor/enriquecer";
import { postJson, WEBHOOK_CONSTRUCTOR_CLIENTE } from "@/lib/servidor/n8n";

// POST /api/clientes/:id/construir { forzar?, incluir_landing? } → genera los entregables del cliente
// (Agente 5.3) vía n8n. Tarda ~3 min: postJson usa node:http, sin el límite de 300 s de fetch().
// Responde lo mismo que el webhook: 200 { ok, cliente_id, estado, resumen_construccion, control_calidad, meta }
// o { ok: false, error } con 400/404/409/422/502.
export async function POST(request: NextRequest, ctx: RouteContext<"/api/clientes/[id]/construir">) {
  if (!(await esAdmin())) return NO_AUTORIZADO();
  const { id } = await ctx.params;
  if (!UUID.test(id)) return Response.json({ ok: false, error: "id inválido" }, { status: 400 });
  let b: { forzar?: unknown; incluir_landing?: unknown } = {};
  try {
    b = (await request.json()) ?? {};
  } catch {
    /* body vacío */
  }
  const payload: Record<string, unknown> = { cliente_id: id };
  if (b.forzar === true) payload.forzar = true;
  if (typeof b.incluir_landing === "boolean") payload.incluir_landing = b.incluir_landing;
  // Las fotos del sitio del negocio mejoran la landing: se leen antes (máx. 20 s) y el flujo las toma del lead. Si falla, sigue sin ellas.
  if (b.incluir_landing !== false) await Promise.race([asegurarFotosCliente(id, b.forzar === true), new Promise((r) => setTimeout(r, 20_000))]);
  try {
    const { status, texto } = await postJson(WEBHOOK_CONSTRUCTOR_CLIENTE, payload);
    let datos: Record<string, unknown>;
    try {
      datos = JSON.parse(texto);
    } catch {
      datos = { ok: false, error: texto.slice(0, 300) || `n8n respondió ${status} sin cuerpo` };
    }
    if (status === 404 && !("ok" in datos)) datos = { ok: false, error: "El flujo del Agente 5.3 no está activo en n8n (ejecuta ./scripts/n8n-setup.sh)." };
    return Response.json(datos, { status: status || 502 });
  } catch (e) {
    const err = e as NodeJS.ErrnoException;
    return Response.json(
      { ok: false, error: err.code === "ECONNREFUSED" ? "No se pudo conectar con n8n. ¿Está corriendo? (docker compose up -d)" : `Error llamando a n8n: ${err.message}` },
      { status: 502 },
    );
  }
}
