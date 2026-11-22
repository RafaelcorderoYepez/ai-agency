import type { NextRequest } from "next/server";
import { claveDedupe, esMovil } from "@/lib/crm/contacto";
import { esAdmin, NO_AUTORIZADO } from "@/lib/servidor/admin";
import { errorCrm, TABLA_LEADS } from "@/lib/servidor/crm";
import { supabase } from "@/lib/servidor/supabase";

const str = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);

// GET /api/crm/leads?proyecto=ID → leads (de un proyecto o de todos), más recientes primero.
export async function GET(request: NextRequest) {
  if (!(await esAdmin())) return NO_AUTORIZADO();
  const proyecto = Number(request.nextUrl.searchParams.get("proyecto"));
  try {
    let q = supabase().from(TABLA_LEADS).select("*").order("created_at", { ascending: false }).limit(2000);
    if (Number.isInteger(proyecto) && proyecto > 0) q = q.eq("proyecto_id", proyecto);
    const { data, error } = await q;
    if (error) return Response.json({ ok: false, error: errorCrm(error.message) }, { status: 502 });
    return Response.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return Response.json({ ok: false, error: (e as Error).message }, { status: 502 });
  }
}

// POST /api/crm/leads { proyecto_id, nombre_negocio, contacto_nombre?, telefono?, email?, sitio_web? } → lead manual.
export async function POST(request: NextRequest) {
  if (!(await esAdmin())) return NO_AUTORIZADO();
  let b: Record<string, unknown>;
  try {
    b = await request.json();
  } catch {
    return Response.json({ ok: false, error: "Body JSON inválido" }, { status: 400 });
  }
  const proyectoId = Number(b.proyecto_id);
  const nombre = str(b.nombre_negocio, 160);
  if (!Number.isInteger(proyectoId) || proyectoId <= 0 || !nombre) {
    return Response.json({ ok: false, error: "Faltan proyecto_id o nombre_negocio" }, { status: 400 });
  }
  const telefono = str(b.telefono, 40);
  const sitio_web = str(b.sitio_web, 300);
  try {
    const { data, error } = await supabase()
      .from(TABLA_LEADS)
      .insert({
        proyecto_id: proyectoId,
        origen: "manual",
        etapa: "nuevo",
        clave_dedupe: claveDedupe({ telefono, sitio_web, nombre_negocio: nombre }),
        nombre_negocio: nombre,
        contacto_nombre: str(b.contacto_nombre, 120),
        telefono,
        whatsapp_probable: esMovil(telefono),
        email: str(b.email, 160)?.toLowerCase() ?? null,
        sitio_web,
      })
      .select("*")
      .single();
    if (error) {
      const duplicado = /duplicate key|leads_clave_dedupe_key/i.test(error.message);
      return Response.json(
        { ok: false, error: duplicado ? "Ya existe un lead con ese teléfono, web o nombre en este proyecto." : errorCrm(error.message), codigo: duplicado ? "duplicado" : undefined },
        { status: duplicado ? 409 : 502 },
      );
    }
    return Response.json(data, { status: 201 });
  } catch (e) {
    return Response.json({ ok: false, error: (e as Error).message }, { status: 502 });
  }
}
