import type { NextRequest } from "next/server";
import { esAdmin, NO_AUTORIZADO } from "@/lib/servidor/admin";
import { crearClienteDesdeLead, errorClientes, SELECT_CLIENTE, TABLA_CLIENTES, UUID } from "@/lib/servidor/clientes";
import { supabase } from "@/lib/servidor/supabase";

// GET /api/clientes?proyecto=ID&lead=UUID → clientes con sus pagos (más recientes primero).
export async function GET(request: NextRequest) {
  if (!(await esAdmin())) return NO_AUTORIZADO();
  const sp = request.nextUrl.searchParams;
  const proyecto = Number(sp.get("proyecto"));
  const lead = sp.get("lead");
  try {
    let q = supabase().from(TABLA_CLIENTES).select(SELECT_CLIENTE).order("created_at", { ascending: false });
    if (Number.isInteger(proyecto) && proyecto > 0) q = q.eq("proyecto_id", proyecto);
    if (lead && UUID.test(lead)) q = q.eq("lead_id", lead);
    const { data, error } = await q;
    if (error) return Response.json({ ok: false, error: errorClientes(error.message) }, { status: 502 });
    return Response.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return Response.json({ ok: false, error: (e as Error).message }, { status: 502 });
  }
}

// POST /api/clientes { lead_id } → convierte un lead ganado en cliente (con hitos de cobro y onboarding).
export async function POST(request: NextRequest) {
  if (!(await esAdmin())) return NO_AUTORIZADO();
  let leadId: unknown;
  try {
    ({ lead_id: leadId } = await request.json());
  } catch {
    return Response.json({ ok: false, error: "Body JSON inválido" }, { status: 400 });
  }
  if (typeof leadId !== "string" || !UUID.test(leadId)) return Response.json({ ok: false, error: "Falta lead_id" }, { status: 400 });
  try {
    const r = await crearClienteDesdeLead(leadId);
    return r.cliente ? Response.json(r.cliente, { status: 201 }) : Response.json({ ok: false, error: r.error }, { status: r.status });
  } catch (e) {
    return Response.json({ ok: false, error: (e as Error).message }, { status: 502 });
  }
}
