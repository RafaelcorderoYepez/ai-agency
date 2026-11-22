"use client";

import type { EstadoCliente } from "@/lib/clientes/tipos";
import { useT } from "@/lib/i18n/idioma";
import { cx } from "../ui";

export const COLOR_ESTADO_CLIENTE: Record<EstadoCliente, string> = {
  onboarding: "border-sky-500/40 bg-sky-500/10 text-sky-300",
  construccion: "border-fuchsia-500/40 bg-fuchsia-500/10 text-fuchsia-200",
  piloto: "border-amber-500/40 bg-amber-500/10 text-amber-300",
  activo: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
  pausado: "border-slate-500/50 bg-slate-500/10 text-slate-300",
  terminado: "border-slate-600 bg-slate-800/60 text-slate-400",
};

export function EtiquetaEstadoCliente({ estado }: { estado: EstadoCliente }) {
  const t = useT().clientes;
  return <span className={cx("inline-flex rounded-full border px-2.5 py-0.5 text-xs whitespace-nowrap", COLOR_ESTADO_CLIENTE[estado])}>{t.estados[estado]}</span>;
}
