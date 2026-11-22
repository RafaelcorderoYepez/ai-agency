import type { NextRequest } from "next/server";
import { esAdmin, NO_AUTORIZADO } from "@/lib/servidor/admin";
import { postJson, WEBHOOK_PROPUESTA_PERSONALIZADA } from "@/lib/servidor/n8n";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// POST /api/crm/leads/:id/propuesta { forzar? } → genera la propuesta personalizada (Agente 4.2) vía n8n.
// Responde lo mismo que el webhook: 200 { ok, lead_id, propuesta_ia } o { ok: false, error } con 400/404/409/422/502.
export async function POST(request: NextRequest, ctx: RouteContext<"/api/crm/leads/[id]/propuesta">) {
  if (!(await esAdmin())) return NO_AUTORIZADO();
  const { id } = await ctx.params;
  if (!UUID.test(id)) return Response.json({ ok: false, error: "id inválido" }, { status: 400 });
  let forzar = false;
  try {
    forzar = (await request.json())?.forzar === true;
  } catch {
    /* body vacío: sin forzar */
  }
  try {
    const { status, texto } = await postJson(WEBHOOK_PROPUESTA_PERSONALIZADA, { lead_id: id, ...(forzar ? { forzar: true } : {}) });
    let datos: Record<string, unknown>;
    try {
      datos = JSON.parse(texto);
    } catch {
      datos = { ok: false, error: texto.slice(0, 300) || `n8n respondió ${status} sin cuerpo` };
    }
    if (status === 404 && !("ok" in datos)) datos = { ok: false, error: "El flujo del Agente 4.2 no está activo en n8n (ejecuta ./scripts/n8n-setup.sh)." };
    return Response.json(datos, { status: status || 502 });
  } catch (e) {
    const err = e as NodeJS.ErrnoException;
    return Response.json(
      { ok: false, error: err.code === "ECONNREFUSED" ? "No se pudo conectar con n8n. ¿Está corriendo? (docker compose up -d)" : `Error llamando a n8n: ${err.message}` },
      { status: 502 },
    );
  }
}
