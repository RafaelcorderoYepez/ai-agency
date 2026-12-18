import type { NextRequest } from "next/server";
import { limpiarNombre } from "@/lib/crm/contacto";
import { esTipoMensaje, tipoSugerido, validarBorrador } from "@/lib/crm/mensaje";
import { leerOferta, ofertaParaMensaje } from "@/lib/crm/oferta";
import type { Lead } from "@/lib/crm/tipos";
import { esAdmin, NO_AUTORIZADO } from "@/lib/servidor/admin";
import { cargarAgencia } from "@/lib/servidor/agencia";
import { errorCrm, TABLA_ACTIVIDADES, TABLA_LEADS } from "@/lib/servidor/crm";
import { ejecutarMotor, ErrorMotor } from "@/lib/servidor/motor";
import { supabase, TABLA } from "@/lib/servidor/supabase";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const corto = (v: unknown, max: number): string | null => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);

/** Solo el dominio del sitio web: la URL completa puede traer rutas o parámetros de seguimiento. */
function dominioDe(url: string | null): string | null {
  if (!url?.trim()) return null;
  try {
    return new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

/** JSON.parse tolerante: recorta espacios y, por si el modelo los añade, las vallas ```json … ```. */
function parsearJson(texto: string): unknown {
  const t = texto.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  try {
    return JSON.parse(t);
  } catch {
    return undefined;
  }
}

// POST /api/crm/leads/:id/mensaje { tipo? } → genera un borrador de WhatsApp con el motor de agentes y lo guarda
// en leads.mensaje_ia. No registra actividad ni cambia la etapa: el consultor lo revisa y lo envía a mano.
export async function POST(request: NextRequest, ctx: RouteContext<"/api/crm/leads/[id]/mensaje">) {
  if (!(await esAdmin())) return NO_AUTORIZADO();
  const { id } = await ctx.params;
  if (!UUID.test(id)) return Response.json({ ok: false, error: "id inválido" }, { status: 400 });

  let tipoPedido: unknown;
  try {
    tipoPedido = (await request.json())?.tipo;
  } catch {
    /* body vacío: se usa el tipo sugerido */
  }
  if (tipoPedido !== undefined && !esTipoMensaje(tipoPedido)) return Response.json({ ok: false, error: "tipo inválido" }, { status: 400 });

  try {
    const { data: lead, error: errLead } = await supabase().from(TABLA_LEADS).select("*").eq("id", id).maybeSingle<Lead>();
    if (errLead) return Response.json({ ok: false, error: errorCrm(errLead.message) }, { status: 500 });
    if (!lead) return Response.json({ ok: false, error: "Lead no encontrado" }, { status: 404 });

    type FilaProyecto = { nicho_objetivo: string | null; output_propuesta: Record<string, unknown> | null; oferta?: unknown };
    let { data: proyecto, error: errProy } = await supabase()
      .from(TABLA)
      .select("nicho_objetivo,output_propuesta,oferta")
      .eq("id", lead.proyecto_id)
      .maybeSingle<FilaProyecto>();
    // Sin la migración de `oferta` se sigue en modo agencia.
    if (errProy && /oferta/i.test(errProy.message)) {
      ({ data: proyecto, error: errProy } = await supabase()
        .from(TABLA)
        .select("nicho_objetivo,output_propuesta")
        .eq("id", lead.proyecto_id)
        .maybeSingle<FilaProyecto>());
    }
    if (errProy) return Response.json({ ok: false, error: errProy.message }, { status: 500 });
    const fichaVendedor = leerOferta(proyecto?.oferta);

    // Solo datos cortos orientados al cliente de la propuesta base; nunca `notas_internas`.
    const prop = proyecto?.output_propuesta ?? null;
    const sol = prop?.solucion_propuesta as { nombre_sistema?: unknown; entregables_clave?: { modulo?: unknown }[] } | undefined;
    const piloto = prop?.estructura_piloto as { duracion?: unknown } | undefined;
    const oferta = fichaVendedor ? ofertaParaMensaje(fichaVendedor) : [
      corto(prop?.titulo_propuesta, 120),
      corto(sol?.nombre_sistema, 120),
      ...(Array.isArray(sol?.entregables_clave) ? sol.entregables_clave.slice(0, 3).map((e) => corto(e?.modulo, 80)) : []),
      piloto?.duracion ? `Piloto de ${corto(piloto.duracion, 40)}` : null,
    ]
      .filter((x): x is string => !!x)
      .slice(0, 4);

    const { data: contactos, error: errAct } = await supabase()
      .from(TABLA_ACTIVIDADES)
      .select("created_at,datos")
      .eq("lead_id", id)
      .eq("tipo", "whatsapp")
      .order("created_at", { ascending: false });
    if (errAct) return Response.json({ ok: false, error: errorCrm(errAct.message) }, { status: 500 });
    const cantidad = contactos?.length ?? 0;
    const ultimo = contactos?.[0] as { created_at: string; datos: { mensaje?: unknown } | null } | undefined;

    // Solo el nombre comercial público: el consultor firma con su propio nombre al enviar. Si falla, se sigue sin él.
    // En modo vendedor firma la empresa de la ficha, no la agencia.
    const agencia = fichaVendedor ? fichaVendedor.nombre_comercial : corto((await cargarAgencia().catch(() => null))?.agencia.nombre_comercial, 80);

    const tipo = tipoPedido ?? tipoSugerido(cantidad);
    const dp = lead.datos_prospeccion ?? {};
    // Sin teléfono, email, ids ni nombre de contacto: el modelo no los necesita.
    const entrada = {
      tipo,
      negocio: {
        nombre: limpiarNombre(lead.nombre_negocio),
        direccion: corto(lead.direccion, 200),
        sitio_web: dominioDe(lead.sitio_web),
        rating: dp.rating_google ?? null,
        total_resenas: dp.total_resenas ?? null,
        motivo_calificacion: corto(dp.motivo_calificacion, 300),
      },
      agencia,
      modo_vendedor: !!fichaVendedor,
      gancho: corto(lead.gancho, 400),
      nicho: proyecto?.nicho_objetivo ?? null,
      oferta,
      contactos_previos: {
        cantidad,
        dias_desde_ultimo: ultimo ? Math.max(0, Math.floor((Date.now() - new Date(ultimo.created_at).getTime()) / 86_400_000)) : null,
        ultimo_mensaje: corto(ultimo?.datos?.mensaje, 500),
      },
    };

    const { output } = await ejecutarMotor({ prompt: "03_2_mensaje_prospecto", mensaje: JSON.stringify(entrada), max_tokens: 4000 });
    const crudo = parsearJson(output);
    if (crudo === undefined) return Response.json({ ok: false, error: "El motor no devolvió un JSON válido" }, { status: 502 });
    const validado = validarBorrador(crudo, tipo);
    if (!validado.ok) return Response.json({ ok: false, error: validado.error }, { status: 502 });

    const { data: actualizado, error: errUp } = await supabase()
      .from(TABLA_LEADS)
      .update({ mensaje_ia: validado.borrador, mensaje_ia_fecha: new Date().toISOString() })
      .eq("id", id)
      .select("*")
      .single();
    if (errUp) return Response.json({ ok: false, error: errorCrm(errUp.message) }, { status: 500 });
    return Response.json({ ok: true, lead: actualizado as Lead, borrador: validado.borrador });
  } catch (e) {
    if (e instanceof ErrorMotor) return Response.json({ ok: false, error: e.message }, { status: e.estado });
    return Response.json({ ok: false, error: (e as Error).message }, { status: 500 });
  }
}
