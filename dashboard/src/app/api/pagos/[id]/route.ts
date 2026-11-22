import type { NextRequest } from "next/server";
import { hoyISO } from "@/lib/crm/contacto";
import { CAMPOS_PAGO, ESTADOS_PAGO } from "@/lib/clientes/tipos";
import { esAdmin, NO_AUTORIZADO } from "@/lib/servidor/admin";
import { errorClientes, sanearCampo, TABLA_PAGOS, UUID } from "@/lib/servidor/clientes";
import { supabase } from "@/lib/servidor/supabase";

type Ctx = RouteContext<"/api/pagos/[id]">;

// PATCH /api/pagos/:id → edita un hito. Marcarlo "pagado" sin fecha_pago usa la de hoy.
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
  for (const campo of CAMPOS_PAGO) {
    if (!(campo in b)) continue;
    const r = sanearCampo(campo, b[campo], { estados: ESTADOS_PAGO });
    if (typeof r === "string") return Response.json({ ok: false, error: r }, { status: 400 });
    cambios[campo] = r[0];
  }
  // Un pago "pagado" siempre lleva fecha: si no viene (o viene vacía), se usa la de hoy.
  if (cambios.estado === "pagado" && !cambios.fecha_pago) cambios.fecha_pago = hoyISO();
  if (cambios.estado === "pendiente") cambios.fecha_pago = null;
  if (!Object.keys(cambios).length) return Response.json({ ok: false, error: "Nada que actualizar" }, { status: 400 });
  const { data, error } = await supabase().from(TABLA_PAGOS).update(cambios).eq("id", id).select("*").maybeSingle();
  if (error) return Response.json({ ok: false, error: errorClientes(error.message) }, { status: 502 });
  if (!data) return Response.json({ ok: false, error: "No existe ese pago" }, { status: 404 });
  return Response.json(data);
}

export async function DELETE(_req: NextRequest, ctx: Ctx) {
  if (!(await esAdmin())) return NO_AUTORIZADO();
  const { id } = await ctx.params;
  if (!UUID.test(id)) return Response.json({ ok: false, error: "id inválido" }, { status: 400 });
  const { error } = await supabase().from(TABLA_PAGOS).delete().eq("id", id);
  if (error) return Response.json({ ok: false, error: errorClientes(error.message) }, { status: 502 });
  return Response.json({ ok: true });
}
