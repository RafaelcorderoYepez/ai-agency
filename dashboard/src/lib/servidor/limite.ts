import "server-only";

// Limitador de peticiones en memoria (ventana fija) para los endpoints públicos. Es un freno básico contra spam y
// fuerza bruta de UNA instancia del dashboard; si algún día hay varias, hay que moverlo a Redis o al proxy.
// Detrás de Caddy, `X-Forwarded-For` trae la IP real del cliente (Caddy descarta la que mande el navegador).

const cubos = new Map<string, { n: number; hasta: number }>();
let ultimaLimpieza = 0;

/** IP del cliente según el proxy; "local" cuando no hay proxy (desarrollo). */
export function ipDe(request: Request): string {
  const xff = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return xff && xff.length <= 64 ? xff : "local";
}

/** Cuenta una petición de `clave`. Devuelve los segundos a esperar si superó `max` en la ventana, o null si pasa. */
export function limitar(clave: string, max: number, ventanaMs: number): number | null {
  if (process.env.NODE_ENV !== "production") return null; // en desarrollo (sin proxy) todas las IP serían "local"
  const ahora = Date.now();
  if (ahora - ultimaLimpieza > 60_000) {
    ultimaLimpieza = ahora;
    for (const [k, v] of cubos) if (v.hasta <= ahora) cubos.delete(k);
  }
  const c = cubos.get(clave);
  if (!c || c.hasta <= ahora) {
    cubos.set(clave, { n: 1, hasta: ahora + ventanaMs });
    return null;
  }
  c.n += 1;
  return c.n > max ? Math.ceil((c.hasta - ahora) / 1000) : null;
}

export const demasiadas = (segundos: number) =>
  Response.json({ ok: false, error: "Demasiados intentos. Inténtalo de nuevo más tarde." }, { status: 429, headers: { "Retry-After": String(segundos) } });
