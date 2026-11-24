"use client";

import { Check, Copy as CopyIcon } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { useT } from "@/lib/i18n/idioma";

/** Isotipo de Malla AI en la cabecera de todas las pantallas internas; enlaza al inicio (Agentes). */
export function LogoMalla() {
  return (
    <Link href="/" aria-label="Malla AI" className="shrink-0 rounded-xl focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none">
      {/* eslint-disable-next-line @next/next/no-img-element -- SVG estático de marca */}
      <img src="/isotipo-malla-ai-oscuro.svg" alt="" className="size-10 rounded-xl shadow-[0_0_16px_-2px_rgba(16,185,129,0.35)]" />
    </Link>
  );
}

export function cx(...clases: (string | false | null | undefined)[]) {
  return clases.filter(Boolean).join(" ");
}

export function Panel({ titulo, icono, children, className, accion }: {
  titulo?: ReactNode;
  icono?: ReactNode;
  children: ReactNode;
  className?: string;
  accion?: ReactNode;
}) {
  return (
    <section className={cx("rounded-2xl border border-borde bg-panel/80 p-5 backdrop-blur", className)}>
      {(titulo || accion) && (
        <header className="mb-4 flex items-center justify-between gap-3">
          <h3 className="flex items-center gap-2 text-sm font-semibold tracking-wide text-slate-200 uppercase">
            {icono}
            {titulo}
          </h3>
          {accion}
        </header>
      )}
      {children}
    </section>
  );
}

export function BotonCopiar({ texto, etiqueta, className }: { texto: string; etiqueta?: string; className?: string }) {
  const t = useT().comun;
  const [copiado, setCopiado] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(texto);
        setCopiado(true);
        setTimeout(() => setCopiado(false), 1500);
      }}
      className={cx(
        "inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-emerald-500/30 px-2.5 py-1 text-xs text-slate-200 transition hover:border-cyan-400 hover:bg-cyan-500/10",
        className,
      )}
      title={t.copiarPortapapeles}
    >
      {copiado ? <Check className="size-3.5 text-emerald-400" /> : <CopyIcon className="size-3.5" />}
      {copiado ? t.copiado : (etiqueta ?? t.copiar)}
    </button>
  );
}

export function Pestanas<T extends string>({ opciones, activa, onCambio }: {
  opciones: { id: T; etiqueta: string; icono?: ReactNode }[];
  activa: T;
  onCambio: (id: T) => void;
}) {
  return (
    <div className="mb-5 flex flex-wrap gap-1 rounded-xl border border-borde bg-black/30 p-1">
      {opciones.map((o) => (
        <button
          key={o.id}
          type="button"
          onClick={() => onCambio(o.id)}
          className={cx(
            "flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm transition",
            o.id === activa
              ? "bg-emerald-500 hover:bg-emerald-400 text-malla-tinta shadow-lg shadow-emerald-950/40"
              : "text-slate-400 hover:bg-white/5 hover:text-slate-200",
          )}
        >
          {o.icono}
          {o.etiqueta}
        </button>
      ))}
    </div>
  );
}

export function Etiqueta({ children, tono = "violeta" }: { children: ReactNode; tono?: "violeta" | "verde" | "ambar" | "gris" | "rojo" }) {
  const tonos = {
    violeta: "border-cyan-500/40 bg-cyan-500/10 text-cyan-200",
    verde: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
    ambar: "border-amber-500/40 bg-amber-500/10 text-amber-300",
    gris: "border-slate-600 bg-slate-800/60 text-slate-400",
    rojo: "border-rose-500/40 bg-rose-500/10 text-rose-300",
  };
  return <span className={cx("inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs", tonos[tono])}>{children}</span>;
}

export function Vacio({ children }: { children: ReactNode }) {
  return <p className="text-sm text-slate-500 italic">{children}</p>;
}

/** Texto multilínea del LLM respetando saltos de línea. */
export function Parrafo({ children, className }: { children?: string; className?: string }) {
  if (!children) return null;
  return <p className={cx("text-sm leading-relaxed whitespace-pre-line text-slate-300", className)}>{children}</p>;
}

export function Lista({ items, marcador = "•" }: { items?: string[]; marcador?: ReactNode }) {
  const t = useT().comun;
  if (!items?.length) return <Vacio>{t.sinDatos}</Vacio>;
  return (
    <ul className="space-y-2">
      {items.map((t, i) => (
        <li key={i} className="flex gap-2.5 text-sm leading-relaxed text-slate-300">
          <span className="mt-0.5 shrink-0 text-cyan-400">{marcador}</span>
          <span>{t}</span>
        </li>
      ))}
    </ul>
  );
}
