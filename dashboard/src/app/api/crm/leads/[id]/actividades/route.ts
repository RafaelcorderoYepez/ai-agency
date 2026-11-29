import type { NextRequest } from "next/server";
import { TIPOS_MANUALES, type Lead, type TipoActividad } from "@/lib/crm/tipos";
import { esAdmin, NO_AUTORIZADO } from "@/lib/servidor/admin";
import { aplicarCadencia, avanzarSiContacto, errorCrm, registrarActividad, TABLA_ACTIVIDADES, TABLA_LEADS } from "@/lib/servidor/crm";
import { supabase } from "@/lib/servidor/supabase";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Ctx = RouteContext<"/api/crm/leads/[id]/actividades">;

// GET /api/crm/leads/:id/actividades → historial, más reciente primero.
export async function GET(_req: NextRequest, ctx: Ctx) {
  if (!(await esAdmin())) return NO_AUTORIZADO();
  const { id } = await ctx.params;
  if (!UUID.test(id)) return Response.json({ ok: false, error: "id inválido" }, { status: 400 });
  const { data, error } = await supabase().from(TABLA_ACTIVIDADES).select("*").eq("lead_id", id).order("created_at", { ascending: false }).limit(500);
  if (error) return Response.json({ ok: false, error: errorCrm(error.message) }, { status: 502 });
  return Response.json(data, { headers: { "Cache-Control": "no-store" } });
}

// POST /api/crm/leads/:id/actividades { tipo, descripcion?, mensaje? } → registra un contacto o nota.
// Un contacto (WhatsApp, llamada, email, reunión) sobre un lead "nuevo" lo pasa a "contactado".
// Responde { actividad, lead } con el lead actualizado.
export async function POST(request: NextRequest, ctx: Ctx) {
  if (!(await esAdmin())) return NO_AUTORIZADO();
  const { id } = await ctx.params;
  if (!UUID.test(id)) return Response.json({ ok: false, error: "id inválido" }, { status: 400 });
  let b: Record<string, unknown>;
  try {
    b = await request.json();
  } catch {
    return Response.json({ ok: false, error: "Body JSON inválido" }, { status: 400 });
  }
  const tipo = b.tipo as TipoActividad;
  if (!TIPOS_MANUALES.includes(tipo)) return Response.json({ ok: false, error: `tipo inválido (usa ${TIPOS_MANUALES.join(", ")})` }, { status: 400 });
  const descripcion = typeof b.descripcion === "string" && b.descripcion.trim() ? b.descripcion.trim().slice(0, 4000) : null;
  if (tipo === "nota" && !descripcion) return Response.json({ ok: false, error: "La nota está vacía" }, { status: 400 });
  const mensaje = typeof b.mensaje === "string" && b.mensaje.trim() ? b.mensaje.trim().slice(0, 4000) : undefined;

  try {
    const { data: lead, error } = await supabase().from(TABLA_LEADS).select("*").eq("id", id).maybeSingle<Lead>();
    if (error) return Response.json({ ok: false, error: errorCrm(error.message) }, { status: 502 });
    if (!lead) return Response.json({ ok: false, error: "No existe ese lead" }, { status: 404 });
    const actividad = await registrarActividad(id, tipo, descripcion, mensaje ? { mensaje } : {});
    const avanzado = await avanzarSiContacto(lead, tipo);
    // La cadencia es secundaria: si falla, la actividad ya está guardada y se devuelve el lead sin ella.
    let actualizado = avanzado;
    try {
      actualizado = await aplicarCadencia(avanzado, tipo);
    } catch (e) {
      console.error(`aplicarCadencia falló (lead ${id}): ${(e as Error).message.slice(0, 200)}`);
    }
    return Response.json({ actividad, lead: actualizado }, { status: 201 });
  } catch (e) {
    return Response.json({ ok: false, error: (e as Error).message }, { status: 502 });
  }
}
