import type { NextRequest } from "next/server";
import { esAdmin, NO_AUTORIZADO } from "@/lib/servidor/admin";
import { importarLeads, sincronizarDiagnosticos } from "@/lib/servidor/crm";

// POST /api/crm/importar { proyecto_id } → copia output_leads del Agente 3 a la tabla leads (sin duplicar)
// y vincula los diagnósticos del proyecto que aún no tienen lead.
export async function POST(request: NextRequest) {
  if (!(await esAdmin())) return NO_AUTORIZADO();
  let proyectoId: number;
  try {
    proyectoId = Number((await request.json()).proyecto_id);
  } catch {
    return Response.json({ ok: false, error: "Body JSON inválido" }, { status: 400 });
  }
  if (!Number.isInteger(proyectoId) || proyectoId <= 0) return Response.json({ ok: false, error: "Falta proyecto_id" }, { status: 400 });
  try {
    const resultado = await importarLeads(proyectoId);
    const diagnosticos = await sincronizarDiagnosticos(proyectoId);
    return Response.json({ ok: true, ...resultado, diagnosticos });
  } catch (e) {
    return Response.json({ ok: false, error: (e as Error).message }, { status: 502 });
  }
}
