import type { NextRequest } from "next/server";
import { cargarAgencia } from "@/lib/servidor/agencia";
import { cargarConfig, cargarInvitado, idValido } from "@/lib/servidor/diagnostico";

// GET /api/diagnostico/:proyectoId/config → config de la app pública (o la genérica si aún es null).
// Público: solo expone nicho_objetivo, config_diagnostico y la marca pública de la agencia (nombre,
// lema, logo y web, para la cabecera), nunca research, propuesta ni datos internos de la agencia.
// Con `?lead=<uuid>` (enlace del CRM) añade `invitado` {negocio, nombre} para personalizar la bienvenida.
export async function GET(req: NextRequest, ctx: RouteContext<"/api/diagnostico/[proyectoId]/config">) {
  const id = idValido((await ctx.params).proyectoId);
  if (!id) return Response.json({ ok: false, error: "proyectoId inválido" }, { status: 400 });
  try {
    const datos = await cargarConfig(id);
    if (!datos) return Response.json({ ok: false, error: `No existe el proyecto ${id}` }, { status: 404 });
    const { agencia: a } = await cargarAgencia();
    const agencia = { nombre_comercial: a.nombre_comercial, lema: a.lema, logo: a.logo, logo_oscuro: a.logo_oscuro, web: a.web };
    const invitado = await cargarInvitado(id, req.nextUrl.searchParams.get("lead")).catch(() => null);
    return Response.json({ ...datos, agencia, invitado }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return Response.json({ ok: false, error: (e as Error).message }, { status: 502 });
  }
}
