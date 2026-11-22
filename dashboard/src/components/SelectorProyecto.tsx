"use client";

import { ChevronDown, FolderKanban, Plus } from "lucide-react";
import { useT } from "@/lib/i18n/idioma";
import type { ProyectoResumen } from "@/lib/tipos";

export default function SelectorProyecto({ proyectos, activoId, deshabilitado, onCambio, onNuevo }: {
  proyectos: ProyectoResumen[];
  activoId: number | null;
  deshabilitado: boolean;
  onCambio: (id: number) => void;
  onNuevo: () => void;
}) {
  const t = useT();
  return (
    <div className="flex items-center gap-2">
      <label className="relative flex items-center">
        <FolderKanban className="pointer-events-none absolute left-3 size-4 text-purple-400" />
        <select
          value={activoId ?? ""}
          disabled={deshabilitado || !proyectos.length}
          onChange={(e) => onCambio(Number(e.target.value))}
          className="h-10 max-w-[22rem] min-w-[16rem] appearance-none truncate rounded-xl border border-borde bg-panel pr-9 pl-9 text-sm text-slate-100 outline-none transition hover:border-purple-400 focus:border-fuchsia-400 disabled:opacity-50"
          title={deshabilitado ? t.selector.espera : t.selector.cambiar}
        >
          {!proyectos.length && <option value="">{t.selector.sinProyectos}</option>}
          {proyectos.map((p) => (
            <option key={p.id} value={p.id} className="bg-panel">
              #{p.id} · {p.nicho_objetivo ?? t.selector.sinNicho} — {p.estado ?? "?"}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 size-4 text-purple-400" />
      </label>
      <button
        type="button"
        onClick={onNuevo}
        disabled={deshabilitado}
        className="flex h-10 items-center gap-1.5 rounded-xl bg-gradient-to-r from-purple-600 to-fuchsia-600 px-4 text-sm font-medium text-white shadow-lg shadow-fuchsia-900/40 transition hover:brightness-110 disabled:opacity-50"
      >
        <Plus className="size-4" /> {t.dashboard.nuevoProyecto}
      </button>
    </div>
  );
}
