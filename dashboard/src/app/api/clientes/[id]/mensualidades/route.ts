import type { NextRequest } from "next/server";
import { esAdmin, NO_AUTORIZADO } from "@/lib/servidor/admin";
import { generarMensualidades, UUID } from "@/lib/servidor/clientes";

// POST /api/clientes/:id/mensualidades → crea las mensualidades HablaHora que faltan (idempotente) → { creadas }.
// 409 si el cliente no tiene cuota mensual e inicio de cuota; 404 si no existe.
export async function POST(_req: NextRequest, ctx: RouteContext<"/api/clientes/[id]/mensualidades">) {
  if (!(await esAdmin())) return NO_AUTORIZADO();
  const { id } = await ctx.params;
  if (!UUID.test(id)) return Response.json({ ok: false, error: "id inválido" }, { status: 400 });
  const noStore = { "Cache-Control": "no-store" };
  try {
    const r = await generarMensualidades(id);
    if (r.error) return Response.json({ ok: false, error: r.error }, { status: r.status, headers: noStore });
    return Response.json({ creadas: r.creadas ?? 0 }, { headers: noStore });
  } catch (e) {
    return Response.json({ ok: false, error: (e as Error).message }, { status: 502, headers: noStore });
  }
}
