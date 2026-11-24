"use client";

import { Languages } from "lucide-react";
import { createContext, use, useEffect, useState, type ReactNode } from "react";
import { en } from "./en";
import { es, type Textos } from "./es";

export type Idioma = "es" | "en";
export const IDIOMAS: Idioma[] = ["es", "en"];
export const TEXTOS: Record<Idioma, Textos> = { es, en };

const CLAVE = "agencia:idioma";
const Contexto = createContext<{ idioma: Idioma; setIdioma: (i: Idioma) => void }>({ idioma: "es", setIdioma: () => {} });

/** Idioma de la interfaz (dashboard, survey y panel). Se recuerda en localStorage; por defecto, el del navegador. */
export function ProveedorIdioma({ children }: { children: ReactNode }) {
  const [idioma, setIdiomaEstado] = useState<Idioma>("es");

  useEffect(() => {
    const guardado = localStorage.getItem(CLAVE);
    const inicial: Idioma = guardado === "en" || guardado === "es" ? guardado : navigator.language.toLowerCase().startsWith("en") ? "en" : "es";
    // Se sincroniza tras montar para no desajustar la hidratación (el HTML del servidor sale en español).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIdiomaEstado(inicial);
  }, []);

  useEffect(() => {
    document.documentElement.lang = idioma;
  }, [idioma]);

  const setIdioma = (i: Idioma) => {
    localStorage.setItem(CLAVE, i);
    setIdiomaEstado(i);
  };

  return <Contexto value={{ idioma, setIdioma }}>{children}</Contexto>;
}

export function useIdioma() {
  return use(Contexto);
}

/** Textos de la interfaz en el idioma activo. */
export function useT(): Textos {
  return TEXTOS[use(Contexto).idioma];
}

/** Selector ES | EN. `variante` adapta el estilo al dashboard (neon) o al survey (claro: marca Eje Operativo, con modo oscuro). */
export function SelectorIdioma({ variante }: { variante: "neon" | "claro" }) {
  const { idioma, setIdioma } = useIdioma();
  const t = TEXTOS[idioma];
  const caja =
    variante === "neon"
      ? "border-borde bg-panel text-purple-200"
      : "border-eje-contorno bg-white text-eje-marino oscuro:border-eje-celeste/25 oscuro:bg-eje-marino oscuro:text-eje-contorno";
  const activo = variante === "neon" ? "bg-gradient-to-r from-purple-600 to-fuchsia-600 text-white" : "bg-eje-marino text-white oscuro:bg-eje-celeste-claro oscuro:text-eje-noche";
  return (
    <div role="group" aria-label={t.comun.idioma} className={`flex h-9 items-center gap-0.5 rounded-lg border p-0.5 print:hidden ${caja}`}>
      <Languages className="mx-1 size-3.5 opacity-70" aria-hidden />
      {IDIOMAS.map((i) => (
        <button
          key={i}
          type="button"
          lang={i}
          aria-pressed={idioma === i}
          onClick={() => setIdioma(i)}
          className={`h-7 rounded-md px-2 text-xs font-semibold uppercase transition ${idioma === i ? activo : "opacity-70 hover:opacity-100"}`}
        >
          {i}
        </button>
      ))}
    </div>
  );
}
