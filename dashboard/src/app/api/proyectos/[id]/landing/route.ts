import { esAdmin, NO_AUTORIZADO } from "@/lib/servidor/admin";
import type { NextRequest } from "next/server";
import { supabase, TABLA } from "@/lib/servidor/supabase";

// GET /api/proyectos/:id/landing → la landing generada por el Agente 5, como página HTML.
// Se sirve por URL (y no con <iframe srcdoc>) porque el CDN de Tailwind no llega a pintar
// dentro de un srcdoc. La cabecera CSP "sandbox" aísla la landing del dashboard: aunque
// comparte dominio, corre con origen opaco y no puede leer cookies ni llamar a /api/*.
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/proyectos/[id]/landing">) {
  if (!(await esAdmin())) return NO_AUTORIZADO();
  const { id } = await ctx.params;
  const numero = Number(id);
  if (!Number.isInteger(numero) || numero <= 0) return new Response("id inválido", { status: 400 });

  try {
    const { data, error } = await supabase()
      .from(TABLA)
      .select("landing:output_construccion->>landing_html")
      .eq("id", numero)
      .maybeSingle<{ landing: string | null }>();
    if (error) return new Response(error.message, { status: 502 });
    if (!data?.landing) return new Response("Este proyecto aún no tiene landing (ejecuta /construir).", { status: 404 });

    return new Response(data.landing, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Content-Security-Policy": "sandbox allow-scripts allow-forms allow-popups",
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    return new Response((e as Error).message, { status: 500 });
  }
}
