import type { NextRequest } from "next/server";
import { cargarConfig, idValido } from "@/lib/servidor/diagnostico";

// GET /api/diagnostico/:proyectoId/config → config de la app pública (o la genérica si aún es null).
// Público: solo expone nicho_objetivo y config_diagnostico, nunca research ni propuesta.
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/diagnostico/[proyectoId]/config">) {
  const id = idValido((await ctx.params).proyectoId);
  if (!id) return Response.json({ ok: false, error: "proyectoId inválido" }, { status: 400 });
  try {
    const datos = await cargarConfig(id);
    if (!datos) return Response.json({ ok: false, error: `No existe el proyecto ${id}` }, { status: 404 });
    return Response.json(datos, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return Response.json({ ok: false, error: (e as Error).message }, { status: 502 });
  }
}
