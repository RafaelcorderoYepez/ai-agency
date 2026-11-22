import type { NextRequest } from "next/server";
import { esAdmin, NO_AUTORIZADO } from "@/lib/servidor/admin";
import { errorClientes, TABLA_CLIENTES, UUID } from "@/lib/servidor/clientes";
import { supabase } from "@/lib/servidor/supabase";

// GET /api/clientes/:id/construccion → entregables del Agente 5.3 sin el HTML de la landing
// (que se sirve en /landing). 404 si aún no se han generado.
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/clientes/[id]/construccion">) {
  if (!(await esAdmin())) return NO_AUTORIZADO();
  const { id } = await ctx.params;
  if (!UUID.test(id)) return Response.json({ ok: false, error: "id inválido" }, { status: 400 });
  const { data, error } = await supabase()
    .from(TABLA_CLIENTES)
    .select(
      "construccion_fecha, resumen_construccion:construccion->resumen_construccion, n8n_workflow_json:construccion->n8n_workflow_json, " +
        "control_calidad:construccion->control_calidad, meta:construccion->meta",
    )
    .eq("id", id)
    .maybeSingle<Record<string, unknown>>();
  if (error) return Response.json({ ok: false, error: errorClientes(error.message) }, { status: 502 });
  if (!data) return Response.json({ ok: false, error: "No existe ese cliente" }, { status: 404 });
  if (!data.construccion_fecha) return Response.json({ ok: false, error: "Este cliente aún no tiene entregables." }, { status: 404 });
  return Response.json(data, { headers: { "Cache-Control": "no-store" } });
}
