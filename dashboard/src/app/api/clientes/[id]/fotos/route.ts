import type { NextRequest } from "next/server";
import { esAdmin, NO_AUTORIZADO } from "@/lib/servidor/admin";
import { UUID } from "@/lib/servidor/clientes";
import { cargarFotosCliente, guardarFotosCliente, releerFotosCliente } from "@/lib/servidor/fotosCliente";

// Fotos del negocio para la landing del cliente (Agente 5.3).
//   GET  → { fecha, estado, sitio_web, fotos, marca }
//   PUT  { fotos, marca? } → guarda la lista editada (usar / descripcion / fotos agregadas); valida y acota todo
//   POST → vuelve a leer el sitio del negocio y fusiona con lo editado
async function conId(ctx: RouteContext<"/api/clientes/[id]/fotos">): Promise<string | Response> {
  if (!(await esAdmin())) return NO_AUTORIZADO();
  const { id } = await ctx.params;
  return UUID.test(id) ? id : Response.json({ ok: false, error: "id inválido" }, { status: 400 });
}
const NO_ENCONTRADO = () => Response.json({ ok: false, error: "No existe ese cliente o no tiene lead asociado" }, { status: 404 });

export async function GET(_req: NextRequest, ctx: RouteContext<"/api/clientes/[id]/fotos">) {
  const id = await conId(ctx);
  if (typeof id !== "string") return id;
  try {
    const r = await cargarFotosCliente(id);
    return r ? Response.json(r, { headers: { "Cache-Control": "no-store" } }) : NO_ENCONTRADO();
  } catch (e) {
    return Response.json({ ok: false, error: (e as Error).message }, { status: 502 });
  }
}

export async function PUT(request: NextRequest, ctx: RouteContext<"/api/clientes/[id]/fotos">) {
  const id = await conId(ctx);
  if (typeof id !== "string") return id;
  let cuerpo: { fotos?: unknown; marca?: unknown } = {};
  try {
    cuerpo = (await request.json()) ?? {};
  } catch {
    return Response.json({ ok: false, error: "Cuerpo inválido" }, { status: 400 });
  }
  if (!Array.isArray(cuerpo.fotos)) return Response.json({ ok: false, error: "Falta la lista «fotos»" }, { status: 400 });
  try {
    const r = await guardarFotosCliente(id, cuerpo.fotos, cuerpo.marca);
    return r ? Response.json(r) : NO_ENCONTRADO();
  } catch (e) {
    return Response.json({ ok: false, error: (e as Error).message }, { status: 502 });
  }
}

export async function POST(_req: NextRequest, ctx: RouteContext<"/api/clientes/[id]/fotos">) {
  const id = await conId(ctx);
  if (typeof id !== "string") return id;
  try {
    const r = await releerFotosCliente(id);
    return r ? Response.json(r) : NO_ENCONTRADO();
  } catch (e) {
    return Response.json({ ok: false, error: (e as Error).message }, { status: 502 });
  }
}
