import type { NextRequest } from "next/server";
import { esAdmin, NO_AUTORIZADO } from "@/lib/servidor/admin";
import { cargarBorrador, UUID } from "@/lib/servidor/clientes";

// GET /api/clientes/borrador?lead=UUID → borrador de contrato para convertir un lead ganado en cliente.
export async function GET(request: NextRequest) {
  if (!(await esAdmin())) return NO_AUTORIZADO();
  const lead = request.nextUrl.searchParams.get("lead");
  if (!lead || !UUID.test(lead)) return Response.json({ ok: false, error: "lead inválido" }, { status: 400 });
  try {
    const r = await cargarBorrador(lead);
    const headers = { "Cache-Control": "no-store" };
    return r.ok ? Response.json({ ok: true, borrador: r.borrador }, { headers }) : Response.json({ ok: false, error: r.error }, { status: r.status, headers });
  } catch (e) {
    return Response.json({ ok: false, error: (e as Error).message }, { status: 502 });
  }
}
