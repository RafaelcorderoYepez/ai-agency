import type { NextRequest } from "next/server";
import { esAdmin, NO_AUTORIZADO } from "@/lib/servidor/admin";
import { UUID } from "@/lib/servidor/clientes";
import { ErrorMotor } from "@/lib/servidor/motor";
import { ajustarLanding, ErrorVersion, MAX_CAMBIOS } from "@/lib/servidor/versionesCliente";

// POST /api/clientes/:id/landing/ajustar { cambios } → modifica la landing actual conservando su diseño.
export async function POST(request: NextRequest, ctx: RouteContext<"/api/clientes/[id]/landing/ajustar">) {
  if (!(await esAdmin())) return NO_AUTORIZADO();
  const { id } = await ctx.params;
  if (!UUID.test(id)) return Response.json({ ok: false, error: "id inválido" }, { status: 400 });
  const cuerpo = (await request.json().catch(() => null)) as { cambios?: unknown } | null;
  const cambios = typeof cuerpo?.cambios === "string" ? cuerpo.cambios.trim() : "";
  if (cambios.length < 5 || cambios.length > MAX_CAMBIOS) {
    return Response.json({ ok: false, error: `Describe los cambios (entre 5 y ${MAX_CAMBIOS} caracteres).` }, { status: 400 });
  }
  try {
    return Response.json({ ok: true, ...(await ajustarLanding(id, cambios)) });
  } catch (e) {
    const estado = e instanceof ErrorVersion || e instanceof ErrorMotor ? e.estado : 502;
    return Response.json({ ok: false, error: (e as Error).message }, { status: estado });
  }
}
