import type { NextRequest } from "next/server";
import { esAdmin, NO_AUTORIZADO } from "@/lib/servidor/admin";
import { errorClientes, TABLA_CLIENTES, UUID } from "@/lib/servidor/clientes";
import { supabase } from "@/lib/servidor/supabase";

// GET /api/clientes/:id/landing[?descargar=1] → la landing del Agente 5.3 como página HTML.
// Igual que la de proyectos: por URL (el CDN de Tailwind no pinta en srcdoc) y con CSP "sandbox",
// que la aísla del dashboard (origen opaco: no lee cookies ni llama a /api/*).
export async function GET(request: NextRequest, ctx: RouteContext<"/api/clientes/[id]/landing">) {
  if (!(await esAdmin())) return NO_AUTORIZADO();
  const { id } = await ctx.params;
  if (!UUID.test(id)) return new Response("id inválido", { status: 400 });
  const { data, error } = await supabase()
    .from(TABLA_CLIENTES)
    .select("nombre_negocio, landing:construccion->>landing_html")
    .eq("id", id)
    .maybeSingle<{ nombre_negocio: string; landing: string | null }>();
  if (error) return new Response(errorClientes(error.message), { status: 502 });
  if (!data?.landing) return new Response("Este cliente no tiene landing generada.", { status: 404 });

  const cabeceras: Record<string, string> = {
    "Content-Type": "text/html; charset=utf-8",
    "Content-Security-Policy": "sandbox allow-scripts allow-forms allow-popups",
    "Cache-Control": "no-store",
  };
  if (request.nextUrl.searchParams.get("descargar")) cabeceras["Content-Disposition"] = 'attachment; filename="index.html"';
  return new Response(data.landing, { headers: cabeceras });
}
