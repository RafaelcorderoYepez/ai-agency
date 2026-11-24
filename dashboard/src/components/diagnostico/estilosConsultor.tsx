"use client";

import type { EstadoDiagnostico } from "@/lib/diagnostico/tipos";
import { useT } from "@/lib/i18n/idioma";
import { cx } from "../ui";

/** Estilos del Panel de Consultor: los mismos tokens del dashboard (marca Malla AI oscura: esmeralda/cian). */
export const INPUT_NEON =
  "w-full rounded-xl border border-borde bg-black/40 px-3 py-2 text-sm text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-cyan-400";
export const BOTON_NEON =
  "inline-flex items-center gap-1.5 rounded-xl border border-borde px-3 py-2 text-sm text-slate-200 transition hover:border-emerald-400 hover:bg-emerald-500/10 disabled:opacity-40";
export const BOTON_PRIMARIO =
  "inline-flex items-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 px-4 py-2 text-sm font-medium text-malla-tinta shadow-lg shadow-emerald-950/40 transition  disabled:opacity-50";

const TONO_ESTADO: Record<EstadoDiagnostico, string> = {
  nuevo: "border-cyan-500/40 bg-cyan-500/10 text-cyan-200",
  en_revision: "border-amber-500/40 bg-amber-500/10 text-amber-300",
  propuesta_enviada: "border-indigo-400/50 bg-indigo-500/15 text-indigo-200",
  ganado: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
  perdido: "border-slate-600 bg-slate-800/60 text-slate-400",
  cerrado: "border-slate-600 bg-slate-800/60 text-slate-400",
};

export function EtiquetaEstado({ estado }: { estado: EstadoDiagnostico }) {
  const t = useT().estados;
  return (
    <span className={cx("inline-flex rounded-full border px-2.5 py-0.5 text-xs whitespace-nowrap", TONO_ESTADO[estado] ?? TONO_ESTADO.nuevo)}>
      {t[estado] ?? estado}
    </span>
  );
}

