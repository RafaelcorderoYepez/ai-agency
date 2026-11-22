import { esAdmin, NO_AUTORIZADO } from "@/lib/servidor/admin";
import type { NextRequest } from "next/server";
import { COLUMNAS_COMPLETAS, supabase, TABLA } from "@/lib/servidor/supabase";

// GET /api/proyectos/:id → proyecto completo, con todos los outputs de los agentes.
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/proyectos/[id]">) {
  if (!(await esAdmin())) return NO_AUTORIZADO();
  const { id } = await ctx.params;
  const numero = Number(id);
  if (!Number.isInteger(numero) || numero <= 0) {
    return Response.json({ error: "id inválido" }, { status: 400 });
  }
  try {
    const { data, error } = await supabase()
      .from(TABLA)
      .select(COLUMNAS_COMPLETAS)
      .eq("id", numero)
      .maybeSingle();
    if (error) return Response.json({ error: error.message }, { status: 502 });
    if (!data) return Response.json({ error: `No existe el proyecto ${numero}` }, { status: 404 });
    return Response.json(data);
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}
