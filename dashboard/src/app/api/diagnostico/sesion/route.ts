import { cookies } from "next/headers";
import { demasiadas, ipDe, limitar } from "@/lib/servidor/limite";
import { adminConfigurado, COOKIE_ADMIN, esAdmin, nuevaSesion, passwordCorrecta } from "@/lib/servidor/admin";

// GET    /api/diagnostico/sesion → { autenticado, configurado }
// POST   /api/diagnostico/sesion { password } → abre sesión (cookie httpOnly)
// DELETE /api/diagnostico/sesion → cierra sesión
export async function GET() {
  return Response.json({ autenticado: await esAdmin(), configurado: adminConfigurado() }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  if (!adminConfigurado()) {
    return Response.json(
      { ok: false, error: "Falta ADMIN_PASSWORD (mínimo 8 caracteres) en dashboard/.env.local. Reinicia npm run dev tras añadirla." },
      { status: 503 },
    );
  }
  // Fuerza bruta: 10 intentos por IP cada 15 minutos (cuenta también los correctos, que son pocos).
  const espera = limitar(`login:${ipDe(request)}`, 10, 15 * 60_000);
  if (espera !== null) return demasiadas(espera);
  let password: unknown;
  try {
    ({ password } = await request.json());
  } catch {
    return Response.json({ ok: false, error: "Body JSON inválido" }, { status: 400 });
  }
  if (!passwordCorrecta(password)) {
    await new Promise((r) => setTimeout(r, 800)); // frena los intentos por fuerza bruta
    return Response.json({ ok: false, error: "Contraseña incorrecta." }, { status: 401 });
  }
  const { valor, maxAge } = nuevaSesion();
  (await cookies()).set(COOKIE_ADMIN, valor, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  });
  return Response.json({ ok: true });
}

export async function DELETE() {
  (await cookies()).delete(COOKIE_ADMIN);
  return Response.json({ ok: true });
}
