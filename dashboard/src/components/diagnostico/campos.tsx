"use client";

// Campos del survey público con la marca Eje Operativo (marca/DESIGN-eje-operativo-light.md y -dark.md):
// cobalto para la interacción en claro, celeste para foco y selección en oscuro (el cobalto nunca como texto).
import { Check } from "lucide-react";
import { useId, type InputHTMLAttributes, type ReactNode } from "react";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

export const CLASE_INPUT =
  "w-full rounded border border-eje-contorno bg-white px-3.5 py-2.5 text-[15px] text-eje-tinta outline-none transition placeholder:text-eje-tenue focus:border-eje-cobalto focus:ring-3 focus:ring-eje-cobalto/15 oscuro:border-eje-apagado/25 oscuro:bg-eje-noche oscuro:text-eje-nieve oscuro:placeholder:text-eje-apagado oscuro:focus:border-eje-celeste oscuro:focus:ring-1 oscuro:focus:ring-eje-celeste";

export function Campo({ etiqueta, ayuda, requerido, children }: { etiqueta: string; ayuda?: string; requerido?: boolean; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-eje-tinta oscuro:text-eje-contorno">
        {etiqueta}
        {requerido && <span className="ml-0.5 text-red-700 oscuro:text-red-300" aria-hidden>*</span>}
      </label>
      {children(id)}
      {ayuda && <p className="mt-1 text-xs text-eje-tenue oscuro:text-eje-apagado">{ayuda}</p>}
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
        "flex cursor-pointer items-center gap-3 rounded-lg border px-3.5 py-3 text-sm transition has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-eje-cobalto/25 oscuro:has-[:focus-visible]:ring-eje-celeste/50",
        marcada
          ? "border-eje-cobalto bg-eje-azulado text-eje-marino oscuro:border-eje-celeste oscuro:bg-eje-panel-3 oscuro:text-eje-nieve"
          : "border-eje-borde bg-white text-eje-tinta hover:border-eje-contorno oscuro:border-eje-celeste/15 oscuro:bg-eje-panel-2 oscuro:text-eje-contorno oscuro:hover:border-eje-celeste/40",
      )}
    >
      <input type={tipo} name={nombre} checked={marcada} onChange={(e) => onCambio(e.target.checked)} className="sr-only" />
      <span
        aria-hidden
        className={cx(
          "grid size-5 shrink-0 place-items-center border-[1.5px] transition",
          tipo === "radio" ? "rounded-full" : "rounded-sm",
          marcada
            ? "a11y-relleno border-eje-cobalto bg-eje-cobalto text-white oscuro:border-eje-celeste"
            : "border-eje-contorno bg-white oscuro:border-eje-apagado/40 oscuro:bg-eje-noche",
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
        "flex w-full items-center gap-4 rounded-lg border p-4 text-left transition focus-visible:ring-3 focus-visible:ring-eje-cobalto/25 focus-visible:outline-none oscuro:focus-visible:ring-eje-celeste/50",
        activo
          ? "border-eje-cobalto bg-eje-azulado oscuro:border-eje-celeste oscuro:bg-eje-panel-3"
          : "border-eje-borde bg-white oscuro:border-eje-celeste/15 oscuro:bg-eje-panel-2",
      )}
    >
      <span className="flex-1">
        <span className="block font-semibold text-eje-marino oscuro:text-eje-nieve">{titulo}</span>
        {descripcion && <span className="mt-0.5 block text-sm text-eje-tenue oscuro:text-eje-apagado">{descripcion}</span>}
      </span>
      <span className={cx("relative h-6 w-11 shrink-0 rounded-full transition", activo ? "a11y-relleno bg-eje-cobalto" : "bg-eje-contorno oscuro:bg-eje-panel-3")}>
        <span className={cx("absolute top-0.5 size-5 rounded-full bg-white shadow transition-all", activo ? "left-[22px]" : "left-0.5")} />
      </span>
    </button>
  );
}

export function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <fieldset className="space-y-3">
      <legend className="mb-3 text-sm font-semibold text-eje-tinta oscuro:text-eje-contorno">{titulo}</legend>
      {children}
    </fieldset>
  );
}
