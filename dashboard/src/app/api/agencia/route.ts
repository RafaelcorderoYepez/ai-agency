import type { NextRequest } from "next/server";
import { esAdmin, NO_AUTORIZADO } from "@/lib/servidor/admin";
import { cargarAgencia, ERROR_ACENTO, sanearAgencia } from "@/lib/servidor/agencia";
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
  if (error && /color_acento/.test(error.message)) {
    // Migración 2026-11-23 pendiente: se guarda el resto y se avisa.
    const { color_acento: _omitido, ...resto } = r.cambios;
    void _omitido;
    ({ error } = await supabase().from("agencia").upsert({ id: 1, ...resto }));
    aviso = ERROR_ACENTO;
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
