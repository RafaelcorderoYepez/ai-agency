import type { NextRequest } from "next/server";
import { esMovil } from "@/lib/crm/contacto";
import { CAMPOS_EDITABLES, ETAPAS, type Etapa, type Lead } from "@/lib/crm/tipos";
import { esAdmin, NO_AUTORIZADO } from "@/lib/servidor/admin";
import { errorCrm, esEspejo, reflejarEnDiagnostico, registrarActividad, TABLA_LEADS } from "@/lib/servidor/crm";
import { supabase } from "@/lib/servidor/supabase";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LARGO: Partial<Record<string, number>> = { nombre_negocio: 160, contacto_nombre: 120, telefono: 40, email: 160, sitio_web: 300, direccion: 240, proxima_accion: 300, motivo_perdida: 300, moneda: 3 };

/** Valida un campo editable. Devuelve [valor] o un mensaje de error. */
function sanear(campo: string, v: unknown): [unknown] | string {
  if (campo === "etapa") return ETAPAS.includes(v as Etapa) ? [v] : `etapa inválida (usa ${ETAPAS.join(", ")})`;
  if (campo === "proxima_accion_fecha") {
    if (v === null || v === "") return [null];
    return typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? [v] : "proxima_accion_fecha debe ser YYYY-MM-DD";
  }
  if (campo === "valor_estimado") {
    if (v === null || v === "") return [null];
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 ? [Math.round(n * 100) / 100] : "valor_estimado debe ser un número ≥ 0";
  }
  if (v === null) return campo === "nombre_negocio" ? "nombre_negocio es obligatorio" : [null];
  if (typeof v !== "string") return `${campo} debe ser texto`;
  const t = v.trim().slice(0, LARGO[campo] ?? 300);
  if (campo === "nombre_negocio" && !t) return "nombre_negocio es obligatorio";
  if (campo === "moneda") return t ? (/^[A-Za-z]{3}$/.test(t) ? [t.toUpperCase()] : "moneda debe ser un código ISO de 3 letras") : [null];
  return [t || null];
}

// GET /api/crm/leads/:id → un lead (la ficha del cliente lo usa para mostrar su propuesta personalizada).
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/crm/leads/[id]">) {
  if (!(await esAdmin())) return NO_AUTORIZADO();
  const { id } = await ctx.params;
  if (!UUID.test(id)) return Response.json({ ok: false, error: "id inválido" }, { status: 400 });
  const { data, error } = await supabase().from(TABLA_LEADS).select("*").eq("id", id).maybeSingle();
  if (error) return Response.json({ ok: false, error: errorCrm(error.message) }, { status: 502 });
  if (!data) return Response.json({ ok: false, error: "No existe ese lead" }, { status: 404 });
  return Response.json(data, { headers: { "Cache-Control": "no-store" } });
}

// PATCH /api/crm/leads/:id → edita campos; un cambio de etapa queda en el historial.
export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/crm/leads/[id]">) {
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
  for (const campo of CAMPOS_EDITABLES) {
    if (!(campo in b)) continue;
    const r = sanear(campo, b[campo]);
    if (typeof r === "string") return Response.json({ ok: false, error: r }, { status: 400 });
    cambios[campo] = r[0];
  }
  if ("telefono" in cambios) cambios.whatsapp_probable = esMovil(cambios.telefono as string | null);
  if ("email" in cambios && typeof cambios.email === "string") cambios.email = cambios.email.toLowerCase();
  if (!Object.keys(cambios).length) return Response.json({ ok: false, error: "Nada que actualizar" }, { status: 400 });

  try {
    const { data: antes, error: e1 } = await supabase().from(TABLA_LEADS).select("etapa").eq("id", id).maybeSingle<Pick<Lead, "etapa">>();
    if (e1) return Response.json({ ok: false, error: errorCrm(e1.message) }, { status: 502 });
    if (!antes) return Response.json({ ok: false, error: "No existe ese lead" }, { status: 404 });
    if (cambios.etapa && cambios.etapa !== "perdido" && !("motivo_perdida" in cambios)) cambios.motivo_perdida = null;

    const { data, error } = await supabase().from(TABLA_LEADS).update(cambios).eq("id", id).select("*").single();
    if (error) return Response.json({ ok: false, error: errorCrm(error.message) }, { status: 502 });
    if (cambios.etapa && cambios.etapa !== antes.etapa) {
      await registrarActividad(id, "cambio_etapa", (cambios.motivo_perdida as string | null) ?? null, { desde: antes.etapa, hasta: cambios.etapa });
      // Panel de Consultor: el diagnóstico vinculado toma el mismo estado.
      if (data.diagnostico_id && esEspejo(cambios.etapa)) await reflejarEnDiagnostico(data.diagnostico_id, cambios.etapa);
    }
    return Response.json(data);
  } catch (e) {
    return Response.json({ ok: false, error: (e as Error).message }, { status: 502 });
  }
}

// DELETE /api/crm/leads/:id → borra el lead y su historial (cascade). Un lead que es cliente no se borra
// (también lo impide la base de datos con ON DELETE RESTRICT; aquí se da un mensaje claro).
export async function DELETE(_req: NextRequest, ctx: RouteContext<"/api/crm/leads/[id]">) {
  if (!(await esAdmin())) return NO_AUTORIZADO();
  const { id } = await ctx.params;
  if (!UUID.test(id)) return Response.json({ ok: false, error: "id inválido" }, { status: 400 });
  try {
    const { data: cliente } = await supabase().from("clientes").select("id,nombre_negocio").eq("lead_id", id).maybeSingle();
    if (cliente) {
      return Response.json(
        { ok: false, codigo: "es_cliente", error: `Este lead es cliente («${cliente.nombre_negocio}»): para borrarlo, elimina antes el cliente en Clientes.` },
        { status: 409 },
      );
    }
    const { error } = await supabase().from(TABLA_LEADS).delete().eq("id", id);
    if (error) return Response.json({ ok: false, error: errorCrm(error.message) }, { status: 502 });
    return Response.json({ ok: true });
  } catch (e) {
    return Response.json({ ok: false, error: (e as Error).message }, { status: 502 });
  }
}
