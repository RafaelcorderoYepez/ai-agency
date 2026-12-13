import type { NextRequest } from "next/server";
import { esAdmin, NO_AUTORIZADO } from "@/lib/servidor/admin";
import { UUID } from "@/lib/servidor/clientes";
import { ErrorVersion, listarVersiones, restaurarVersion } from "@/lib/servidor/versionesCliente";

// Historial de entregables del cliente.
//   GET  → { versiones: [{ id, created_at, construccion_fecha, origen }] }
//   POST { version_id } → restaura esa versión (la actual pasa al historial)
const fallo = (e: unknown) => Response.json({ ok: false, error: (e as Error).message }, { status: e instanceof ErrorVersion ? e.estado : 502 });

export async function GET(_req: NextRequest, ctx: RouteContext<"/api/clientes/[id]/versiones">) {
  if (!(await esAdmin())) return NO_AUTORIZADO();
  const { id } = await ctx.params;
  if (!UUID.test(id)) return Response.json({ ok: false, error: "id inválido" }, { status: 400 });
  try {
    return Response.json({ versiones: await listarVersiones(id) }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return fallo(e);
  }
}

export async function POST(request: NextRequest, ctx: RouteContext<"/api/clientes/[id]/versiones">) {
  if (!(await esAdmin())) return NO_AUTORIZADO();
  const { id } = await ctx.params;
  const cuerpo = (await request.json().catch(() => null)) as { version_id?: unknown } | null;
  const version = typeof cuerpo?.version_id === "string" ? cuerpo.version_id : "";
  if (!UUID.test(id) || !UUID.test(version)) return Response.json({ ok: false, error: "id inválido" }, { status: 400 });
  try {
    await restaurarVersion(id, version);
    return Response.json({ ok: true });
  } catch (e) {
    return fallo(e);
  }
}
