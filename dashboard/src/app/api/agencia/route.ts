import type { NextRequest } from "next/server";
import { esAdmin, NO_AUTORIZADO } from "@/lib/servidor/admin";
import { avisoMigracion, cargarAgencia, esColumnaOpcional, sanearAgencia, sinOpcionales } from "@/lib/servidor/agencia";
import { supabase } from "@/lib/servidor/supabase";

// GET /api/agencia → datos y branding de la agencia (para el membrete y la firma de las propuestas).
export async function GET() {
  if (!(await esAdmin())) return NO_AUTORIZADO();
  const { agencia, error } = await cargarAgencia();
  return Response.json({ ...agencia, aviso: error ?? null }, { headers: { "Cache-Control": "no-store" } });
}

// PUT /api/agencia { ...campos } → guarda los datos de la agencia (fila única id = 1).
export async function PUT(request: NextRequest) {
  if (!(await esAdmin())) return NO_AUTORIZADO();
  let b: Record<string, unknown>;
  try {
    b = await request.json();
  } catch {
    return Response.json({ ok: false, error: "Body JSON inválido" }, { status: 400 });
  }
  const r = sanearAgencia(b);
  if ("error" in r) return Response.json({ ok: false, error: r.error }, { status: 400 });
  let { error } = await supabase().from("agencia").upsert({ id: 1, ...r.cambios });
  let aviso: string | null = null;
  if (error && esColumnaOpcional(error.message)) {
    // Migración de una columna opcional pendiente: se guarda el resto y se avisa.
    aviso = avisoMigracion(error.message);
    ({ error } = await supabase().from("agencia").upsert({ id: 1, ...sinOpcionales(r.cambios) }));
  }
  if (error) {
    const falta = /does not exist|could not find the table|schema cache/i.test(error.message);
    return Response.json(
      { ok: false, error: falta ? "Falta aplicar supabase/migraciones/2026-11-22_agencia_branding.sql en el SQL Editor de Supabase." : error.message },
      { status: 502 },
    );
  }
  return Response.json({ ...(await cargarAgencia()).agencia, aviso });
}
