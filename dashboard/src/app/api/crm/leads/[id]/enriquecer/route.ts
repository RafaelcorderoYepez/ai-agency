import type { NextRequest } from "next/server";
import type { Lead } from "@/lib/crm/tipos";
import { esAdmin, NO_AUTORIZADO } from "@/lib/servidor/admin";
import { errorCrm, TABLA_LEADS } from "@/lib/servidor/crm";
import { enriquecerLead, urlDeSitio } from "@/lib/servidor/enriquecer";
import { supabase } from "@/lib/servidor/supabase";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// POST /api/crm/leads/:id/enriquecer → lee las páginas públicas del sitio web del lead (inicio y contacto) y guarda
// correos, WhatsApp y redes encontrados en datos_prospeccion.contactos_web. Rellena solo el correo y las redes si están
// vacíos. No cambia la etapa ni registra actividad. Responde con el lead actualizado y el resultado.
export async function POST(_req: NextRequest, ctx: RouteContext<"/api/crm/leads/[id]/enriquecer">) {
  if (!(await esAdmin())) return NO_AUTORIZADO();
  const { id } = await ctx.params;
  if (!UUID.test(id)) return Response.json({ ok: false, error: "id inválido" }, { status: 400 });
  try {
    const { data: lead, error } = await supabase().from(TABLA_LEADS).select("*").eq("id", id).maybeSingle<Lead>();
    if (error) return Response.json({ ok: false, error: errorCrm(error.message) }, { status: 502 });
    if (!lead) return Response.json({ ok: false, error: "No existe ese lead" }, { status: 404 });
    if (!urlDeSitio(lead.sitio_web)) return Response.json({ ok: false, error: "El lead no tiene un sitio web válido (http/https)." }, { status: 409 });
    const x = await enriquecerLead(lead);
    return Response.json({ ok: true, lead: x.lead, resultado: x.resultado, correo_nuevo: x.correoNuevo });
  } catch (e) {
    return Response.json({ ok: false, error: (e as Error).message }, { status: 502 });
  }
}
