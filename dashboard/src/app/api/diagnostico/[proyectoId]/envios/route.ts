import { randomUUID } from "node:crypto";
import { after, type NextRequest } from "next/server";
import { detalleInicial, total } from "@/lib/diagnostico/precios";
import { sanearEnvio } from "@/lib/diagnostico/validacion";
import { esAdmin, NO_AUTORIZADO } from "@/lib/servidor/admin";
import { vincularConCanal } from "@/lib/servidor/crm";
import { cargarConfig, idValido, mensajeSupabase } from "@/lib/servidor/diagnostico";
import { demasiadas, ipDe, limitar } from "@/lib/servidor/limite";
import { generarPropuestaAutomatica } from "@/lib/servidor/propuestaAuto";
import { supabase, TABLA_DIAGNOSTICOS } from "@/lib/servidor/supabase";

type Ctx = RouteContext<"/api/diagnostico/[proyectoId]/envios">;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// POST /api/diagnostico/:proyectoId/envios → guarda un survey (público).
// El precio se recalcula aquí con la config del servidor: nunca se confía en el del navegador.
export async function POST(request: NextRequest, ctx: Ctx) {
  const id = idValido((await ctx.params).proyectoId);
  if (!id) return Response.json({ ok: false, error: "proyectoId inválido" }, { status: 400 });

  // Endpoint público: 8 envíos por IP y hora (un negocio real envía uno; el resto es spam o pruebas).
  const espera = limitar(`envio:${ipDe(request)}`, 8, 60 * 60_000);
  if (espera !== null) return demasiadas(espera);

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
    const diagnosticoId = randomUUID();
    const moneda = proyecto.config.branding.moneda;
    const { error } = await supabase()
      .from(TABLA_DIAGNOSTICOS)
      .insert({
        id: diagnosticoId,
        proyecto_id: id,
        created_at: ahora,
        updated_at: ahora,
        estado: "nuevo",
        datos_cliente: saneado.datos,
        respuestas_survey: { ...saneado.respuestas, precio_detalle: detalle },
        precio_calculado: total(detalle),
        moneda,
        // Condiciones por defecto en el idioma en que respondió el cliente.
        condiciones_pago: (saneado.respuestas.idioma === "en" ? proyecto.config_en : proyecto.config).precios_base.condiciones_pago_default,
      });
    if (error) return Response.json({ ok: false, error: mensajeSupabase(error.message) }, { status: 502 });

    // CRM: el diagnóstico se asocia a su lead (enlace ?lead=, teléfono o email) o crea uno nuevo.
    // Si falla, el diagnóstico ya quedó guardado: no se le muestra un error al cliente.
    const leadId = typeof body.lead_id === "string" && UUID.test(body.lead_id) ? body.lead_id : null;
    try {
      const { lead, canal } = await vincularConCanal(
        { id: diagnosticoId, proyecto_id: id, datos_cliente: saneado.datos, respuestas_survey: saneado.respuestas, precio_calculado: total(detalle), moneda },
        leadId,
      );
      // Canal de entrada (decidido aquí, nunca por el navegador). Si falla, el diagnóstico ya está guardado.
      await supabase()
        .from(TABLA_DIAGNOSTICOS)
        .update({ respuestas_survey: { ...saneado.respuestas, precio_detalle: detalle, canal } })
        .eq("id", diagnosticoId)
        .then(({ error: e }) => e && console.error("Diagnóstico: no se pudo guardar el canal", diagnosticoId, e.message));
      // Propuesta automática tras responder; generarPropuestaAutomatica nunca lanza.
      after(() => generarPropuestaAutomatica(lead));
    } catch (e) {
      console.error("CRM: no se pudo vincular el diagnóstico", diagnosticoId, (e as Error).message);
    }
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
