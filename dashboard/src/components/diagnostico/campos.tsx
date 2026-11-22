"use client";

import { Check } from "lucide-react";
import { useId, type InputHTMLAttributes, type ReactNode } from "react";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

export const CLASE_INPUT =
  "w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-[15px] text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-blue-700 focus:ring-4 focus:ring-blue-700/15 oscuro:border-slate-700 oscuro:bg-slate-900 oscuro:text-slate-100 oscuro:placeholder:text-slate-500 oscuro:focus:border-blue-400 oscuro:focus:ring-blue-400/20";

export function Campo({ etiqueta, ayuda, requerido, children }: { etiqueta: string; ayuda?: string; requerido?: boolean; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-slate-700 oscuro:text-slate-300">
        {etiqueta}
        {requerido && <span className="ml-0.5 text-rose-600" aria-hidden>*</span>}
      </label>
      {children(id)}
      {ayuda && <p className="mt-1 text-xs text-slate-500">{ayuda}</p>}
    </div>
  );
}

export function Texto({ etiqueta, ayuda, requerido, valor, onCambio, ...resto }: {
  etiqueta: string;
  ayuda?: string;
  requerido?: boolean;
  valor: string;
  onCambio: (v: string) => void;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">) {
  return (
    <Campo etiqueta={etiqueta} ayuda={ayuda} requerido={requerido}>
      {(id) => <input id={id} value={valor} onChange={(e) => onCambio(e.target.value)} required={requerido} className={CLASE_INPUT} {...resto} />}
    </Campo>
  );
}

/** Tarjeta seleccionable (checkbox o radio) con detalle opcional a la derecha. */
export function Opcion({ marcada, onCambio, children, detalle, tipo = "checkbox", nombre }: {
  marcada: boolean;
  onCambio: (v: boolean) => void;
  children: ReactNode;
  detalle?: ReactNode;
  tipo?: "checkbox" | "radio";
  nombre?: string;
}) {
  return (
    <label
      className={cx(
        "flex cursor-pointer items-center gap-3 rounded-lg border px-3.5 py-3 text-sm transition has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-blue-700/20",
        marcada
          ? "border-blue-700 bg-blue-50 text-blue-950 oscuro:border-blue-400 oscuro:bg-blue-950/40 oscuro:text-blue-100"
          : "border-slate-200 bg-white hover:border-slate-300 oscuro:border-slate-700 oscuro:bg-slate-900 oscuro:hover:border-slate-600",
      )}
    >
      <input type={tipo} name={nombre} checked={marcada} onChange={(e) => onCambio(e.target.checked)} className="sr-only" />
      <span
        aria-hidden
        className={cx(
          "grid size-5 shrink-0 place-items-center border transition",
          tipo === "radio" ? "rounded-full" : "rounded",
          marcada ? "border-blue-700 bg-blue-700 text-white oscuro:border-blue-400 oscuro:bg-blue-500" : "border-slate-300 oscuro:border-slate-600",
        )}
      >
        {marcada && <Check className="size-3.5" strokeWidth={3} />}
      </span>
      <span className="flex-1">{children}</span>
      {detalle}
    </label>
  );
}

/** Selección múltiple. `opciones` son los valores canónicos (español); `etiqueta` los muestra en el idioma activo. */
export function Multiple({ opciones, valor, onCambio, etiqueta = (o) => o }: {
  opciones: string[];
  valor: string[];
  onCambio: (v: string[]) => void;
  etiqueta?: (o: string) => string;
}) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {opciones.map((o) => (
        <Opcion key={o} marcada={valor.includes(o)} onCambio={(m) => onCambio(m ? [...valor, o] : valor.filter((x) => x !== o))}>
          {etiqueta(o)}
        </Opcion>
      ))}
    </div>
  );
}

export function Interruptor({ activo, onCambio, titulo, descripcion }: { activo: boolean; onCambio: (v: boolean) => void; titulo: string; descripcion?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={activo}
      onClick={() => onCambio(!activo)}
      className={cx(
        "flex w-full items-center gap-4 rounded-xl border p-4 text-left transition focus-visible:ring-4 focus-visible:ring-blue-700/20 focus-visible:outline-none",
        activo ? "border-blue-700 bg-blue-50 oscuro:border-blue-400 oscuro:bg-blue-950/40" : "border-slate-200 bg-white oscuro:border-slate-700 oscuro:bg-slate-900",
      )}
    >
      <span className="flex-1">
        <span className="block font-semibold">{titulo}</span>
        {descripcion && <span className="mt-0.5 block text-sm text-slate-500 oscuro:text-slate-400">{descripcion}</span>}
      </span>
      <span className={cx("relative h-6 w-11 shrink-0 rounded-full transition", activo ? "bg-blue-700 oscuro:bg-blue-500" : "bg-slate-300 oscuro:bg-slate-700")}>
        <span className={cx("absolute top-0.5 size-5 rounded-full bg-white shadow transition-all", activo ? "left-[22px]" : "left-0.5")} />
      </span>
    </button>
  );
}

export function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <fieldset className="space-y-3">
      <legend className="mb-3 text-sm font-semibold text-slate-700 oscuro:text-slate-300">{titulo}</legend>
      {children}
    </fieldset>
  );
}
