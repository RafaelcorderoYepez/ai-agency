import { esAdmin, NO_AUTORIZADO } from "@/lib/servidor/admin";
import { COLUMNAS_RESUMEN, supabase, TABLA } from "@/lib/servidor/supabase";

// GET /api/proyectos → lista de proyectos (sin los outputs, para que sea liviana).
export async function GET() {
  if (!(await esAdmin())) return NO_AUTORIZADO();
  try {
    const { data, error } = await supabase()
      .from(TABLA)
      .select(COLUMNAS_RESUMEN)
      .order("id", { ascending: false });
    if (error) return Response.json({ error: error.message }, { status: 502 });
    return Response.json(data);
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}

// POST /api/proyectos { nicho_objetivo } → crea un proyecto en estado "pendiente".
export async function POST(request: Request) {
  if (!(await esAdmin())) return NO_AUTORIZADO();
  let nicho: unknown;
  try {
    ({ nicho_objetivo: nicho } = await request.json());
  } catch {
    return Response.json({ error: "Body JSON inválido" }, { status: 400 });
  }
  const texto = typeof nicho === "string" ? nicho.replace(/\s+/g, " ").trim() : "";
  if (texto.length < 5 || texto.length > 200) {
    return Response.json(
      { error: 'Describe el nicho en 5 a 200 caracteres (ej. "clínicas dentales en Santiago de Chile").' },
      { status: 400 },
    );
  }
  try {
    const { data, error } = await supabase()
      .from(TABLA)
      .insert({ nicho_objetivo: texto, estado: "pendiente" })
      .select(COLUMNAS_RESUMEN)
      .single();
    if (error) return Response.json({ error: error.message }, { status: 502 });
    return Response.json(data, { status: 201 });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}
