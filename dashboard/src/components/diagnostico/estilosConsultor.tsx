"use client";

import type { EstadoDiagnostico } from "@/lib/diagnostico/tipos";
import { useT } from "@/lib/i18n/idioma";
import { cx } from "../ui";

/** Estilos del Panel de Consultor: los mismos tokens del dashboard (fondo, panel, borde, morado/fucsia). */
export const INPUT_NEON =
  "w-full rounded-xl border border-borde bg-black/40 px-3 py-2 text-sm text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-fuchsia-400";
export const BOTON_NEON =
  "inline-flex items-center gap-1.5 rounded-xl border border-borde px-3 py-2 text-sm text-purple-200 transition hover:border-purple-400 hover:bg-purple-500/10 disabled:opacity-40";
export const BOTON_PRIMARIO =
  "inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 to-fuchsia-600 px-4 py-2 text-sm font-medium text-white shadow-lg shadow-fuchsia-950/50 transition hover:brightness-110 disabled:opacity-50";

const TONO_ESTADO: Record<EstadoDiagnostico, string> = {
  nuevo: "border-fuchsia-500/40 bg-fuchsia-500/10 text-fuchsia-200",
  en_revision: "border-amber-500/40 bg-amber-500/10 text-amber-300",
  propuesta_enviada: "border-purple-400/50 bg-purple-500/15 text-purple-200",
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

