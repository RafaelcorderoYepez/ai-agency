import { Loader2 } from "lucide-react";

/**
 * Pantalla de carga del módulo de diagnóstico. Es la MISMA en el fallback de Suspense de cada página y en
 * el primer render de sus componentes cliente: si difieren, React avisa de un desajuste de hidratación.
 */
export default function Cargando() {
  return (
    <div className="grid min-h-screen place-items-center text-slate-500">
      <Loader2 className="size-6 animate-spin" />
    </div>
  );
}
