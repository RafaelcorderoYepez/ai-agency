"use client";

import { Moon, Sun } from "lucide-react";
import { createContext, use, useEffect, useState, type ReactNode } from "react";
import { useT } from "@/lib/i18n/idioma";

const CLAVE = "diagnostico:tema";
const Contexto = createContext<{ oscuro: boolean; alternar: () => void }>({ oscuro: false, alternar: () => {} });

/** Contenedor de la app de diagnóstico: aplica la clase .oscuro (variante `oscuro:`) y recuerda la elección. */
export function ProveedorTema({ children, className }: { children: ReactNode; className?: string }) {
  const [oscuro, setOscuro] = useState(false);

  useEffect(() => {
    const guardado = localStorage.getItem(CLAVE);
    // Se sincroniza con la preferencia guardada o la del sistema tras montar (evita desajustes de hidratación).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOscuro(guardado ? guardado === "oscuro" : matchMedia("(prefers-color-scheme: dark)").matches);
  }, []);

  const alternar = () =>
    setOscuro((v) => {
      localStorage.setItem(CLAVE, v ? "claro" : "oscuro");
      return !v;
    });

  return (
    <Contexto value={{ oscuro, alternar }}>
      <div
        className={`${oscuro ? "oscuro" : ""} ${className ?? ""}`}
        style={{ colorScheme: oscuro ? "dark" : "light" }}
      >
        {children}
      </div>
    </Contexto>
  );
}

export function BotonTema() {
  const { oscuro, alternar } = use(Contexto);
  const t = useT().comun;
  return (
    <button
      type="button"
      onClick={alternar}
      className="grid size-9 place-items-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-100 oscuro:border-slate-700 oscuro:text-slate-300 oscuro:hover:bg-slate-800 print:hidden"
      title={oscuro ? t.modoClaro : t.modoOscuro}
      aria-label={oscuro ? t.cambiarAClaro : t.cambiarAOscuro}
    >
      {oscuro ? <Sun className="size-4" /> : <Moon className="size-4" />}
    </button>
  );
}
