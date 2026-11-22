import type { NextRequest } from "next/server";
import { pagosCsv, type Pago } from "@/lib/clientes/tipos";
import { esAdmin, NO_AUTORIZADO } from "@/lib/servidor/admin";
import { errorClientes, TABLA_PAGOS, UUID } from "@/lib/servidor/clientes";
import { supabase, TABLA } from "@/lib/servidor/supabase";

// GET /api/pagos/csv?cliente=UUID&proyecto=ID&sep=;|, → descarga los pagos en CSV (para contabilidad).
export async function GET(request: NextRequest) {
  if (!(await esAdmin())) return NO_AUTORIZADO();
  const sp = request.nextUrl.searchParams;
  const cliente = sp.get("cliente");
  const proyecto = Number(sp.get("proyecto"));
  const sep = sp.get("sep") === ";" ? ";" : ",";
  try {
    let q = supabase()
      .from(TABLA_PAGOS)
      .select("*, clientes!inner(nombre_negocio, identificador_fiscal, proyecto_id)")
      .order("fecha_vencimiento", { ascending: true, nullsFirst: false });
    if (cliente && UUID.test(cliente)) q = q.eq("cliente_id", cliente);
    if (Number.isInteger(proyecto) && proyecto > 0) q = q.eq("clientes.proyecto_id", proyecto);
    const [{ data, error }, { data: proyectos }] = await Promise.all([q, supabase().from(TABLA).select("id,nicho_objetivo")]);
    if (error) return Response.json({ ok: false, error: errorClientes(error.message) }, { status: 502 });
    const nombres = new Map((proyectos ?? []).map((p) => [p.id, p.nicho_objetivo]));
    type Fila = Pago & { clientes: { nombre_negocio: string; identificador_fiscal: string | null; proyecto_id: number } };
    const filas = ((data ?? []) as Fila[]).map(({ clientes, ...p }) => ({
      ...p,
      cliente: clientes.nombre_negocio,
      identificador_fiscal: clientes.identificador_fiscal,
      proyecto: nombres.get(clientes.proyecto_id) ?? `#${clientes.proyecto_id}`,
    }));
    const fecha = new Date().toISOString().slice(0, 10);
    return new Response(pagosCsv(filas, sep), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="pagos_${fecha}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    return Response.json({ ok: false, error: (e as Error).message }, { status: 502 });
  }
}
