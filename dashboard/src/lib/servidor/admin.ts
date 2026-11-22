import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

// Sesión de consultor: protege el dashboard principal (src/proxy.ts) y el Panel de Consultor. La contraseña (ADMIN_PASSWORD) vive solo en el servidor:
// con NEXT_PUBLIC_ quedaría incrustada en el JavaScript que descarga cualquier visitante.
// La cookie es httpOnly y lleva "<expira>.<hmac>" firmado con la propia contraseña,
// así que cambiarla en .env.local invalida todas las sesiones abiertas.

export const COOKIE_ADMIN = "diag_admin";
const DURACION_S = 12 * 60 * 60;

function clave(): string | null {
  const c = process.env.ADMIN_PASSWORD;
  return c && c.length >= 8 ? c : null;
}

const firmar = (valor: string, secreto: string) => createHmac("sha256", secreto).update(`diag:${valor}`).digest("hex");

function iguales(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function adminConfigurado(): boolean {
  return clave() !== null;
}

export function passwordCorrecta(intento: unknown): boolean {
  const c = clave();
  if (!c || typeof intento !== "string") return false;
  // Se comparan hashes de igual longitud para no filtrar la longitud de la contraseña.
  return iguales(firmar(intento, "cmp"), firmar(c, "cmp"));
}

export function nuevaSesion(): { valor: string; maxAge: number } {
  const expira = String(Math.floor(Date.now() / 1000) + DURACION_S);
  return { valor: `${expira}.${firmar(expira, clave()!)}`, maxAge: DURACION_S };
}

/** Verifica el valor de la cookie (lo usan esAdmin() y src/proxy.ts). */
export function sesionValida(valor: string | undefined): boolean {
  const c = clave();
  if (!c || !valor) return false;
  const [expira, firma] = valor.split(".");
  if (!expira || !firma || Number(expira) < Date.now() / 1000) return false;
  return iguales(firma, firmar(expira, c));
}

export async function esAdmin(): Promise<boolean> {
  return sesionValida((await cookies()).get(COOKIE_ADMIN)?.value);
}

export const NO_AUTORIZADO = () => Response.json({ ok: false, error: "Sesión de consultor requerida." }, { status: 401 });
