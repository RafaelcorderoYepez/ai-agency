import { esAdmin, NO_AUTORIZADO } from "@/lib/servidor/admin";

// GET /api/tipos-cambio → tasas respecto a USD (1 USD = N unidades), para totales aproximados.
// Fuente pública y gratuita, actualizada una vez al día; solo se le pide la tabla de tasas
// (no se envía ningún dato). Se guarda en memoria 6 h para no consultarla en cada carga.
const FUENTE = "https://open.er-api.com/v6/latest/USD";
const VIGENCIA_MS = 6 * 60 * 60 * 1000;
let cache: { en: number; datos: { base: "USD"; fecha: string; tasas: Record<string, number> } } | null = null;

export async function GET() {
  if (!(await esAdmin())) return NO_AUTORIZADO();
  if (cache && Date.now() - cache.en < VIGENCIA_MS) return Response.json(cache.datos);
  try {
    const res = await fetch(FUENTE, { signal: AbortSignal.timeout(8000), cache: "no-store" });
    const j = await res.json();
    if (!res.ok || j.result !== "success" || typeof j.rates !== "object") throw new Error("respuesta inesperada de la fuente");
    const datos = { base: "USD" as const, fecha: new Date(j.time_last_update_unix * 1000).toISOString().slice(0, 10), tasas: j.rates as Record<string, number> };
    cache = { en: Date.now(), datos };
    return Response.json(datos);
  } catch (e) {
    // Sin tipo de cambio la app sigue funcionando: solo no muestra los totales aproximados.
    if (cache) return Response.json(cache.datos);
    return Response.json({ ok: false, error: `No se pudo obtener el tipo de cambio: ${(e as Error).message}` }, { status: 502 });
  }
}
