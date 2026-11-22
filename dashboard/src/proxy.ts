import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_ADMIN, sesionValida } from "@/lib/servidor/admin";

// Protege el dashboard principal, el CRM, los clientes, el Panel de Consultor y sus APIs con la sesión de consultor (misma contraseña que
// el Panel de Consultor). Quedan públicos: el survey /diagnostico/[id], su config y su envío.
// Las rutas de API vuelven a comprobar la sesión con esAdmin() (defensa en profundidad).
export function proxy(request: NextRequest) {
  if (sesionValida(request.cookies.get(COOKIE_ADMIN)?.value)) return NextResponse.next();

  if (request.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.json({ ok: false, error: "Sesión de consultor requerida." }, { status: 401 });
  }
  const login = new URL("/login", request.url);
  login.searchParams.set("siguiente", request.nextUrl.pathname + request.nextUrl.search);
  return NextResponse.redirect(login);
}

export const config = {
  matcher: [
    "/",
    "/crm",
    "/clientes",
    "/configuracion",
    "/propuesta/:leadId",
    "/diagnostico/:proyectoId/admin",
    "/api/proyectos/:path*",
    "/api/agentes/:path*",
    "/api/crm/:path*",
    "/api/clientes/:path*",
    "/api/pagos/:path*",
    "/api/tipos-cambio",
    "/api/agencia",
  ],
};
