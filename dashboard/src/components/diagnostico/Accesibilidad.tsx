"use client";

import { Accessibility, Check, Contrast, Droplet, Link2, Minus, Moon, Plus, RotateCcw, SunDim, Type, X } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useT } from "@/lib/i18n/idioma";
import { cx } from "./campos";

type Contraste = "normal" | "alto" | "negativo" | "suave";

export interface AjustesA11y {
  /** 0 = 100 %; cada paso suma 12,5 % (máx. 150 %). */
  escala: number;
  grises: boolean;
  contraste: Contraste;
  subrayar: boolean;
  legible: boolean;
}

const INICIALES: AjustesA11y = { escala: 0, grises: false, contraste: "normal", subrayar: false, legible: false };
const CLAVE = "diagnostico:a11y";
const MAX_ESCALA = 4;

/** Estado del menú + clases y filtro CSS a aplicar en el contenedor del survey. */
export function useAccesibilidad() {
  const [ajustes, setAjustes] = useState<AjustesA11y>(INICIALES);

  useEffect(() => {
    try {
      const guardado = JSON.parse(localStorage.getItem(CLAVE) ?? "null");
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (guardado && typeof guardado === "object") setAjustes({ ...INICIALES, ...guardado });
    } catch {
      /* preferencias corruptas: se ignoran */
    }
  }, []);

  useEffect(() => {
    localStorage.setItem(CLAVE, JSON.stringify(ajustes));
    // Tailwind usa rem: escalar la fuente raíz agranda todo el texto y los espaciados proporcionalmente.
    const html = document.documentElement;
    html.style.fontSize = ajustes.escala ? `${100 + ajustes.escala * 12.5}%` : "";
    return () => {
      html.style.fontSize = "";
    };
  }, [ajustes]);

  const filtros = [
    ajustes.grises && "grayscale(1)",
    ajustes.contraste === "negativo" && "invert(1) hue-rotate(180deg)",
    ajustes.contraste === "suave" && "contrast(0.75) brightness(1.05)",
  ].filter(Boolean);

  const clases = cx(ajustes.contraste === "alto" && "a11y-alto", ajustes.subrayar && "a11y-subrayar", ajustes.legible && "a11y-legible");
  const estilo: CSSProperties = filtros.length ? { filter: filtros.join(" ") } : {};
  return { ajustes, setAjustes, clases, estilo };
}

function Interruptor({ activo, onClick, icono, children }: { activo: boolean; onClick: () => void; icono: React.ReactNode; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={activo}
      onClick={onClick}
      className={cx(
        "flex flex-col items-center justify-center gap-1.5 rounded-xl border-2 p-3 text-center text-xs font-semibold transition focus-visible:ring-4 focus-visible:ring-blue-600/40 focus-visible:outline-none",
        activo ? "border-eje-cobalto bg-blue-50 text-blue-900" : "border-slate-200 bg-white text-slate-700 hover:border-slate-300",
      )}
    >
      <span className="relative">
        {icono}
        {activo && <Check className="absolute -top-1.5 -right-3 size-3.5 rounded-full bg-eje-cobalto p-0.5 text-white" strokeWidth={4} />}
      </span>
      {children}
    </button>
  );
}

/** Botón flotante + panel. Debe renderizarse FUERA del contenedor filtrado (un filter rompe position: fixed). */
export function MenuAccesibilidad({ ajustes, onCambio }: { ajustes: AjustesA11y; onCambio: (a: AjustesA11y) => void }) {
  const textos = useT();
  const t = textos.a11y;
  const [abierto, setAbierto] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const set = (cambio: Partial<AjustesA11y>) => onCambio({ ...ajustes, ...cambio });
  const contraste = (c: Contraste) => set({ contraste: ajustes.contraste === c ? "normal" : c });
  const activos = ajustes.escala > 0 || ajustes.grises || ajustes.contraste !== "normal" || ajustes.subrayar || ajustes.legible;

  useEffect(() => {
    if (!abierto) return;
    panel.current?.querySelector<HTMLElement>("button")?.focus();
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAbierto(false);
        boton.current?.focus();
      }
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [abierto]);

  return (
    <div className="fixed right-4 bottom-4 z-50 font-sans print:hidden" style={{ fontFamily: "system-ui, sans-serif" }}>
      {abierto && (
        <div
          ref={panel}
          role="dialog"
          aria-modal="false"
          aria-label={t.titulo}
          className="mb-3 w-[19rem] rounded-2xl border border-slate-200 bg-white p-4 text-slate-900 shadow-2xl"
        >
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold">
              <Accessibility className="size-5 text-eje-cobalto" /> {t.titulo}
            </h2>
            <button type="button" onClick={() => setAbierto(false)} className="grid size-8 place-items-center rounded-lg hover:bg-slate-100" aria-label={textos.comun.cerrar}>
              <X className="size-4" />
            </button>
          </div>

          <div className="mb-3 rounded-xl border-2 border-slate-200 p-3">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <Type className="size-4" /> {t.tamano}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => set({ escala: Math.max(0, ajustes.escala - 1) })}
                disabled={ajustes.escala === 0}
                aria-label={t.disminuir}
                className="grid size-9 place-items-center rounded-lg border border-slate-300 hover:bg-slate-100 disabled:opacity-40"
              >
                <Minus className="size-4" />
              </button>
              <div className="flex flex-1 gap-1" aria-hidden>
                {Array.from({ length: MAX_ESCALA + 1 }, (_, i) => (
                  <span key={i} className={cx("h-2 flex-1 rounded-full", i <= ajustes.escala ? "bg-eje-cobalto" : "bg-slate-200")} />
                ))}
              </div>
              <span className="w-12 text-right text-sm font-semibold tabular-nums" aria-live="polite">
                {100 + ajustes.escala * 12.5}%
              </span>
              <button
                type="button"
                onClick={() => set({ escala: Math.min(MAX_ESCALA, ajustes.escala + 1) })}
                disabled={ajustes.escala === MAX_ESCALA}
                aria-label={t.aumentar}
                className="grid size-9 place-items-center rounded-lg border border-slate-300 hover:bg-slate-100 disabled:opacity-40"
              >
                <Plus className="size-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Interruptor activo={ajustes.grises} onClick={() => set({ grises: !ajustes.grises })} icono={<Droplet className="size-5" />}>
              {t.grises}
            </Interruptor>
            <Interruptor activo={ajustes.contraste === "alto"} onClick={() => contraste("alto")} icono={<Contrast className="size-5" />}>
              {t.altoContraste}
            </Interruptor>
            <Interruptor activo={ajustes.contraste === "negativo"} onClick={() => contraste("negativo")} icono={<Moon className="size-5" />}>
              {t.negativo}
            </Interruptor>
            <Interruptor activo={ajustes.contraste === "suave"} onClick={() => contraste("suave")} icono={<SunDim className="size-5" />}>
              {t.suave}
            </Interruptor>
            <Interruptor activo={ajustes.subrayar} onClick={() => set({ subrayar: !ajustes.subrayar })} icono={<Link2 className="size-5" />}>
              {t.subrayar}
            </Interruptor>
            <Interruptor activo={ajustes.legible} onClick={() => set({ legible: !ajustes.legible })} icono={<Type className="size-5" />}>
              {t.legible}
            </Interruptor>
          </div>

          <button
            type="button"
            onClick={() => onCambio(INICIALES)}
            disabled={!activos}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 py-2 text-sm font-semibold hover:bg-slate-100 disabled:opacity-40"
          >
            <RotateCcw className="size-4" /> {t.restablecer}
          </button>
        </div>
      )}

      <div className="flex justify-end">
        <button
          ref={boton}
          type="button"
          onClick={() => setAbierto((v) => !v)}
          aria-expanded={abierto}
          aria-label={t.abrir}
          title={t.abrir}
          className="relative grid size-14 place-items-center rounded-full bg-eje-cobalto text-white shadow-xl ring-4 ring-white transition hover:bg-eje-cobalto-hover focus-visible:ring-eje-celeste focus-visible:outline-none"
        >
          <Accessibility className="size-7" />
          {activos && <span className="absolute top-0.5 right-0.5 size-3.5 rounded-full border-2 border-white bg-emerald-500" aria-hidden />}
        </button>
      </div>
    </div>
  );
}
