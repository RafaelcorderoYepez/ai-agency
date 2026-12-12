import { createHash } from "node:crypto";
import type { NextRequest } from "next/server";
import { esAdmin, NO_AUTORIZADO } from "@/lib/servidor/admin";
import { COLUMNAS_COMPLETAS, supabase, TABLA } from "@/lib/servidor/supabase";

const COLUMNAS = ["output_research", "output_copy", "output_leads", "output_propuesta", "output_construccion", "config_diagnostico"] as const;

// GET /api/proyectos/:id/huella → { estado, huellas: { <columna>: "<sha1 corto>" | null } }.
// Una huella por columna de resultado: el dashboard la compara antes y después de ejecutar un agente para saber si
// terminó aunque el navegador haya perdido la conexión durante la espera (los agentes tardan hasta ~5 min).
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/proyectos/[id]/huella">) {
  if (!(await esAdmin())) return NO_AUTORIZADO();
  const numero = Number((await ctx.params).id);
  if (!Number.isInteger(numero) || numero <= 0) return Response.json({ error: "id inválido" }, { status: 400 });
  try {
    const { data, error } = await supabase().from(TABLA).select(COLUMNAS_COMPLETAS).eq("id", numero).maybeSingle<Record<string, unknown>>();
    if (error) return Response.json({ error: error.message }, { status: 502 });
    if (!data) return Response.json({ error: `No existe el proyecto ${numero}` }, { status: 404 });
    const huellas = Object.fromEntries(
      COLUMNAS.map((c) => [c, data[c] == null ? null : createHash("sha1").update(JSON.stringify(data[c])).digest("hex").slice(0, 12)]),
    );
    return Response.json({ estado: data.estado ?? null, huellas }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}
