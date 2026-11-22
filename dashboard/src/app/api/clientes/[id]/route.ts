import type { NextRequest } from "next/server";
import { CAMPOS_CLIENTE, ESTADOS_CLIENTE } from "@/lib/clientes/tipos";
import { esAdmin, NO_AUTORIZADO } from "@/lib/servidor/admin";
import { errorClientes, SELECT_CLIENTE, sanearCampo, TABLA_CLIENTES, UUID } from "@/lib/servidor/clientes";
import { supabase } from "@/lib/servidor/supabase";

type Ctx = RouteContext<"/api/clientes/[id]">;

// GET /api/clientes/:id → cliente con sus pagos.
export async function GET(_req: NextRequest, ctx: Ctx) {
  if (!(await esAdmin())) return NO_AUTORIZADO();
  const { id } = await ctx.params;
  if (!UUID.test(id)) return Response.json({ ok: false, error: "id inválido" }, { status: 400 });
  const { data, error } = await supabase().from(TABLA_CLIENTES).select(SELECT_CLIENTE).eq("id", id).maybeSingle();
  if (error) return Response.json({ ok: false, error: errorClientes(error.message) }, { status: 502 });
  if (!data) return Response.json({ ok: false, error: "No existe ese cliente" }, { status: 404 });
  return Response.json(data, { headers: { "Cache-Control": "no-store" } });
}

// PATCH /api/clientes/:id → edita datos, estado, contrato, notas u onboarding.
export async function PATCH(request: NextRequest, ctx: Ctx) {
  if (!(await esAdmin())) return NO_AUTORIZADO();
  const { id } = await ctx.params;
  if (!UUID.test(id)) return Response.json({ ok: false, error: "id inválido" }, { status: 400 });
  let b: Record<string, unknown>;
  try {
    b = await request.json();
  } catch {
    return Response.json({ ok: false, error: "Body JSON inválido" }, { status: 400 });
  }
  const cambios: Record<string, unknown> = {};
  for (const campo of CAMPOS_CLIENTE) {
    if (!(campo in b)) continue;
    const r = sanearCampo(campo, b[campo], { estados: ESTADOS_CLIENTE });
    if (typeof r === "string") return Response.json({ ok: false, error: r }, { status: 400 });
    cambios[campo] = r[0];
  }
  if (typeof cambios.email === "string") cambios.email = cambios.email.toLowerCase();
  if (!Object.keys(cambios).length) return Response.json({ ok: false, error: "Nada que actualizar" }, { status: 400 });
  const { data, error } = await supabase().from(TABLA_CLIENTES).update(cambios).eq("id", id).select(SELECT_CLIENTE).maybeSingle();
  if (error) return Response.json({ ok: false, error: errorClientes(error.message) }, { status: 502 });
  if (!data) return Response.json({ ok: false, error: "No existe ese cliente" }, { status: 404 });
  return Response.json(data);
}

// DELETE /api/clientes/:id → borra el cliente y sus pagos (el lead sigue en el CRM como ganado).
export async function DELETE(_req: NextRequest, ctx: Ctx) {
  if (!(await esAdmin())) return NO_AUTORIZADO();
  const { id } = await ctx.params;
  if (!UUID.test(id)) return Response.json({ ok: false, error: "id inválido" }, { status: 400 });
  const { error } = await supabase().from(TABLA_CLIENTES).delete().eq("id", id);
  if (error) return Response.json({ ok: false, error: errorClientes(error.message) }, { status: 502 });
  return Response.json({ ok: true });
}
