import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { detalleInicial, total } from "@/lib/diagnostico/precios";
import { sanearEnvio } from "@/lib/diagnostico/validacion";
import { esAdmin, NO_AUTORIZADO } from "@/lib/servidor/admin";
import { cargarConfig, idValido, mensajeSupabase } from "@/lib/servidor/diagnostico";
import { supabase, TABLA_DIAGNOSTICOS } from "@/lib/servidor/supabase";

type Ctx = RouteContext<"/api/diagnostico/[proyectoId]/envios">;

// POST /api/diagnostico/:proyectoId/envios → guarda un survey (público).
// El precio se recalcula aquí con la config del servidor: nunca se confía en el del navegador.
export async function POST(request: NextRequest, ctx: Ctx) {
  const id = idValido((await ctx.params).proyectoId);
  if (!id) return Response.json({ ok: false, error: "proyectoId inválido" }, { status: 400 });

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "Body JSON inválido" }, { status: 400 });
  }
  // Honeypot: campo oculto que solo rellenan los bots. Se responde OK sin guardar.
  if (typeof body.sitio_web_url === "string" && body.sitio_web_url.trim()) return Response.json({ ok: true });

  try {
    const proyecto = await cargarConfig(id);
    if (!proyecto) return Response.json({ ok: false, error: `No existe el proyecto ${id}` }, { status: 404 });

    const saneado = sanearEnvio(body, proyecto.config);
    if (!saneado.ok) return Response.json({ ok: false, error: saneado.error }, { status: 422 });

    const detalle = detalleInicial(proyecto.config, saneado.respuestas);
    const ahora = new Date().toISOString();
    const { error } = await supabase()
      .from(TABLA_DIAGNOSTICOS)
      .insert({
        id: randomUUID(),
        proyecto_id: id,
        created_at: ahora,
        updated_at: ahora,
        estado: "nuevo",
        datos_cliente: saneado.datos,
        respuestas_survey: { ...saneado.respuestas, precio_detalle: detalle },
        precio_calculado: total(detalle),
        moneda: proyecto.config.branding.moneda,
        // Condiciones por defecto en el idioma en que respondió el cliente.
        condiciones_pago: (saneado.respuestas.idioma === "en" ? proyecto.config_en : proyecto.config).precios_base.condiciones_pago_default,
      });
    if (error) return Response.json({ ok: false, error: mensajeSupabase(error.message) }, { status: 502 });
    return Response.json({ ok: true }, { status: 201 });
  } catch (e) {
    return Response.json({ ok: false, error: (e as Error).message }, { status: 502 });
  }
}

// GET /api/diagnostico/:proyectoId/envios → diagnósticos del proyecto (solo consultor).
export async function GET(_req: NextRequest, ctx: Ctx) {
  if (!(await esAdmin())) return NO_AUTORIZADO();
  const id = idValido((await ctx.params).proyectoId);
  if (!id) return Response.json({ ok: false, error: "proyectoId inválido" }, { status: 400 });
  try {
    const { data, error } = await supabase()
      .from(TABLA_DIAGNOSTICOS)
      .select("*")
      .eq("proyecto_id", id)
      .order("created_at", { ascending: false });
    if (error) return Response.json({ ok: false, error: mensajeSupabase(error.message) }, { status: 502 });
    return Response.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return Response.json({ ok: false, error: (e as Error).message }, { status: 502 });
  }
}
