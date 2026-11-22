"use client";

import { useEffect, useState } from "react";
import { AGENCIA_VACIA, type Agencia } from "@/lib/propuestas/comun";

// Datos de la agencia para el membrete y la firma. Se piden una vez por carga de página;
// tras guardar en Configuración se invalida con invalidarAgencia().
let cache: Promise<Agencia> | null = null;

export function invalidarAgencia() {
  cache = null;
}

export function useAgencia(): Agencia {
  const [agencia, setAgencia] = useState<Agencia>(AGENCIA_VACIA);
  useEffect(() => {
    cache ??= fetch("/api/agencia", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : AGENCIA_VACIA))
      .catch(() => AGENCIA_VACIA);
    let vivo = true;
    cache.then((a) => vivo && setAgencia({ ...AGENCIA_VACIA, ...a }));
    return () => {
      vivo = false;
    };
  }, []);
  return agencia;
}
