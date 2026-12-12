import type { NextRequest } from "next/server";
import { esAdmin, NO_AUTORIZADO } from "@/lib/servidor/admin";
import { enriquecerProyecto } from "@/lib/servidor/enriquecer";

// POST /api/crm/enriquecer { proyecto_id, forzar? } → busca contactos en el sitio web de los leads del proyecto que aún
// no se han revisado (todos con `forzar`), hasta 80 por llamada. Solo consultor. Una búsqueda en lote a la vez.
export async function POST(request: NextRequest) {
  if (!(await esAdmin())) return NO_AUTORIZADO();
  let b: { proyecto_id?: unknown; forzar?: unknown };
  try {
    b = await request.json();
  } catch {
    return Response.json({ ok: false, error: "Body JSON inválido" }, { status: 400 });
  }
  const proyectoId = Number(b.proyecto_id);
  if (!Number.isInteger(proyectoId) || proyectoId <= 0) return Response.json({ ok: false, error: "proyecto_id inválido" }, { status: 400 });
  try {
    const r = await enriquecerProyecto(proyectoId, b.forzar === true);
    return Response.json({ ok: true, ...r });
  } catch (e) {
    const m = (e as Error).message;
    return Response.json({ ok: false, error: m }, { status: /en curso/.test(m) ? 409 : 502 });
  }
}
