import type { NextRequest } from "next/server";
import { esPlanId } from "@/lib/hablahora/planes";
import { total } from "@/lib/diagnostico/precios";
import { COLUMNAS_DOCUMENTOS, ESTADOS_DIAGNOSTICO, type CuotaMensual, type LineaPrecio, type PrecioDetalle } from "@/lib/diagnostico/tipos";
import { esAdmin, NO_AUTORIZADO } from "@/lib/servidor/admin";
import { esEspejo, reflejarEnLead } from "@/lib/servidor/crm";
import { mensajeSupabase } from "@/lib/servidor/diagnostico";
import { supabase, TABLA_DIAGNOSTICOS } from "@/lib/servidor/supabase";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CATEGORIAS: LineaPrecio["categoria"][] = ["web", "ia", "automatizacion", "asistente", "otro"];

// Suscripción mensual (HablaHora): plan del catálogo y montos finitos >= 0. No entra en el total único.
function sanearCuota(v: unknown): CuotaMensual | null {
  const c = v && typeof v === "object" ? (v as Record<string, unknown>) : null;
  if (!c || !esPlanId(c.plan)) return null;
  const cuota = Number(c.cuota);
  const incluidas = Number(c.conversaciones_incluidas);
  const excedente = Number(c.excedente_por_conversacion);
  if (![cuota, incluidas, excedente].every((n) => Number.isFinite(n) && n >= 0)) return null;
  const concepto = typeof c.concepto === "string" ? c.concepto.trim().slice(0, 200) : "";
  return { plan: c.plan, concepto: concepto || "Suscripción mensual HablaHora", cuota, conversaciones_incluidas: Math.round(incluidas), excedente_por_conversacion: excedente };
}

function sanearDetalle(v: unknown): PrecioDetalle | null {
  const d = v && typeof v === "object" ? (v as Record<string, unknown>) : null;
  if (!d || !Array.isArray(d.lineas)) return null;
  const lineas = d.lineas.slice(0, 60).flatMap((x, i): LineaPrecio[] => {
    const l = x && typeof x === "object" ? (x as Record<string, unknown>) : {};
    const monto = Number(l.monto);
    const concepto = typeof l.concepto === "string" ? l.concepto.trim().slice(0, 200) : "";
    if (!concepto || !Number.isFinite(monto) || monto < 0) return [];
    const categoria = CATEGORIAS.includes(l.categoria as LineaPrecio["categoria"]) ? (l.categoria as LineaPrecio["categoria"]) : "otro";
    return [{ id: typeof l.id === "string" ? l.id.slice(0, 40) : `l-${i}`, concepto, categoria, monto }];
  });
  const pct = Number(d.descuento_pct);
  const detalle: PrecioDetalle = { lineas, descuento_pct: Number.isFinite(pct) ? Math.min(100, Math.max(0, pct)) : 0 };
  const cuota = sanearCuota(d.cuota_mensual);
  if (cuota) detalle.cuota_mensual = cuota;
  return detalle;
}

// PATCH /api/diagnostico/envios/:id → guarda los cambios del consultor (precio, notas, documentos, estado).
export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/diagnostico/envios/[id]">) {
  if (!(await esAdmin())) return NO_AUTORIZADO();
  const { id } = await ctx.params;
  if (!UUID.test(id)) return Response.json({ ok: false, error: "id inválido" }, { status: 400 });

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "Body JSON inválido" }, { status: 400 });
  }

  const cambios: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (body.estado !== undefined) {
    if (!ESTADOS_DIAGNOSTICO.includes(body.estado as never)) {
      return Response.json({ ok: false, error: `estado inválido (usa ${ESTADOS_DIAGNOSTICO.join(", ")})` }, { status: 400 });
    }
    cambios.estado = body.estado;
  }
  for (const campo of ["condiciones_pago", "notas_consultor", ...COLUMNAS_DOCUMENTOS] as const) {
    if (typeof body[campo] === "string") cambios[campo] = (body[campo] as string).slice(0, 200_000);
  }

  try {
    if (body.precio_detalle !== undefined) {
      const detalle = sanearDetalle(body.precio_detalle);
      if (!detalle) return Response.json({ ok: false, error: "precio_detalle inválido" }, { status: 400 });
      // El desglose vive dentro de respuestas_survey: se lee la fila para no pisar las respuestas.
      const { data, error } = await supabase().from(TABLA_DIAGNOSTICOS).select("respuestas_survey").eq("id", id).maybeSingle();
      if (error) return Response.json({ ok: false, error: mensajeSupabase(error.message) }, { status: 502 });
      if (!data) return Response.json({ ok: false, error: "No existe ese diagnóstico" }, { status: 404 });
      cambios.respuestas_survey = { ...(data.respuestas_survey ?? {}), precio_detalle: detalle };
      cambios.precio_calculado = total(detalle);
    }

    // Estado anterior: el panel envía siempre el estado al guardar, y solo un cambio real se refleja en el CRM.
    let estadoAntes: string | null = null;
    if (cambios.estado) {
      const { data: previo } = await supabase().from(TABLA_DIAGNOSTICOS).select("estado").eq("id", id).maybeSingle<{ estado: string }>();
      estadoAntes = previo?.estado ?? null;
    }

    const { data, error } = await supabase().from(TABLA_DIAGNOSTICOS).update(cambios).eq("id", id).select("*").maybeSingle();
    if (error) return Response.json({ ok: false, error: mensajeSupabase(error.message) }, { status: 502 });
    if (!data) return Response.json({ ok: false, error: "No existe ese diagnóstico" }, { status: 404 });
    // CRM: propuesta enviada / ganado / perdido se reflejan en el lead vinculado.
    if (esEspejo(cambios.estado) && cambios.estado !== estadoAntes) {
      try {
        await reflejarEnLead(id, cambios.estado);
      } catch (e) {
        console.error("CRM: no se pudo reflejar el estado en el lead", id, (e as Error).message);
      }
    }
    return Response.json(data);
  } catch (e) {
    return Response.json({ ok: false, error: (e as Error).message }, { status: 502 });
  }
}
