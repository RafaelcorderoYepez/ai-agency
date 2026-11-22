import type { NextRequest } from "next/server";
import { CAMPOS_PAGO, ESTADOS_PAGO } from "@/lib/clientes/tipos";
import { esAdmin, NO_AUTORIZADO } from "@/lib/servidor/admin";
import { errorClientes, sanearCampo, TABLA_CLIENTES, TABLA_PAGOS, UUID } from "@/lib/servidor/clientes";
import { supabase } from "@/lib/servidor/supabase";

// POST /api/clientes/:id/pagos { concepto, monto, ... } → nuevo hito de cobro (moneda por defecto: la del cliente).
export async function POST(request: NextRequest, ctx: RouteContext<"/api/clientes/[id]/pagos">) {
  if (!(await esAdmin())) return NO_AUTORIZADO();
  const { id } = await ctx.params;
  if (!UUID.test(id)) return Response.json({ ok: false, error: "id inválido" }, { status: 400 });
  let b: Record<string, unknown>;
  try {
    b = await request.json();
  } catch {
    return Response.json({ ok: false, error: "Body JSON inválido" }, { status: 400 });
  }
  const fila: Record<string, unknown> = { cliente_id: id, estado: "pendiente" };
  for (const campo of CAMPOS_PAGO) {
    if (!(campo in b)) continue;
    const r = sanearCampo(campo, b[campo], { estados: ESTADOS_PAGO });
    if (typeof r === "string") return Response.json({ ok: false, error: r }, { status: 400 });
    fila[campo] = r[0];
  }
  if (!fila.concepto || fila.monto == null) return Response.json({ ok: false, error: "Faltan concepto o monto" }, { status: 400 });
  if (fila.estado === "pagado" && !fila.fecha_pago) fila.fecha_pago = new Date().toISOString().slice(0, 10);
  try {
    if (!fila.moneda) {
      const { data: c } = await supabase().from(TABLA_CLIENTES).select("moneda").eq("id", id).maybeSingle<{ moneda: string | null }>();
      fila.moneda = c?.moneda ?? null;
    }
    const { data, error } = await supabase().from(TABLA_PAGOS).insert(fila).select("*").single();
    if (error) return Response.json({ ok: false, error: errorClientes(error.message) }, { status: /foreign key/i.test(error.message) ? 404 : 502 });
    return Response.json(data, { status: 201 });
  } catch (e) {
    return Response.json({ ok: false, error: (e as Error).message }, { status: 502 });
  }
}
