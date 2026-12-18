import type { NextRequest } from "next/server";
import { leerOferta, sanearOferta } from "@/lib/crm/oferta";
import { esAdmin, NO_AUTORIZADO } from "@/lib/servidor/admin";
import { supabase, TABLA } from "@/lib/servidor/supabase";

const FALTA_MIGRACION = "Falta aplicar supabase/migraciones/2026-12-19_oferta_vendedor.sql en el SQL Editor de Supabase.";
const columnaFalta = (m: string) => /oferta/i.test(m) && /column|schema cache|does not exist/i.test(m);

function idDe(valor: string): number | null {
  const n = Number(valor);
  return Number.isInteger(n) && n > 0 ? n : null;
}

// GET /api/proyectos/:id/oferta → { oferta: OfertaVendedor | null }. Sin la migración devuelve null y el aviso.
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/proyectos/[id]/oferta">) {
  if (!(await esAdmin())) return NO_AUTORIZADO();
  const id = idDe((await ctx.params).id);
  if (!id) return Response.json({ error: "id inválido" }, { status: 400 });
  try {
    const { data, error } = await supabase().from(TABLA).select("oferta").eq("id", id).maybeSingle<{ oferta: unknown }>();
    if (error) return Response.json(columnaFalta(error.message) ? { oferta: null, aviso: FALTA_MIGRACION } : { error: error.message }, { status: columnaFalta(error.message) ? 200 : 502 });
    if (!data) return Response.json({ error: `No existe el proyecto ${id}` }, { status: 404 });
    return Response.json({ oferta: leerOferta(data.oferta) });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}

// PUT /api/proyectos/:id/oferta { oferta: {...} | null } → guarda la ficha (null la quita y vuelve al modo agencia).
export async function PUT(request: NextRequest, ctx: RouteContext<"/api/proyectos/[id]/oferta">) {
  if (!(await esAdmin())) return NO_AUTORIZADO();
  const id = idDe((await ctx.params).id);
  if (!id) return Response.json({ error: "id inválido" }, { status: 400 });
  let cuerpo: unknown;
  try {
    cuerpo = await request.json();
  } catch {
    return Response.json({ error: "Body JSON inválido" }, { status: 400 });
  }
  const r = sanearOferta((cuerpo as { oferta?: unknown } | null)?.oferta);
  if (!r.ok) return Response.json({ error: r.error }, { status: 400 });
  try {
    const { data, error } = await supabase().from(TABLA).update({ oferta: r.oferta }).eq("id", id).select("id").maybeSingle();
    if (error) return Response.json({ error: columnaFalta(error.message) ? FALTA_MIGRACION : error.message }, { status: columnaFalta(error.message) ? 409 : 502 });
    if (!data) return Response.json({ error: `No existe el proyecto ${id}` }, { status: 404 });
    return Response.json({ oferta: r.oferta });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}
