"use client";

import { Briefcase, CheckCircle2, Circle, Hammer, Loader2, Lock, PenLine, Play, RotateCcw, Search, Users } from "lucide-react";
import { useEffect, useState, type ComponentType } from "react";
import { faltantes, tieneDatos, type Agente, type NumeroAgente } from "@/lib/agentes";
import type { Proyecto } from "@/lib/tipos";
import { cx } from "./ui";

export const ICONOS: Record<NumeroAgente, ComponentType<{ className?: string }>> = {
  1: Search,
  2: PenLine,
  3: Users,
  4: Briefcase,
  5: Hammer,
};

/** Una línea con la cifra clave de cada entregable. */
function resumen(agente: Agente, p: Proyecto): string | null {
  switch (agente.numero) {
    case 1: {
      const r = p.output_research;
      return `${r?.dolores_principales?.length ?? 0} dolores · ${r?.competidores_analizados?.length ?? 0} competidores`;
    }
    case 2: {
      const c = p.output_copy;
      return `${c?.secuencia_cold_email?.length ?? 0} emails · ${c?.anuncios_meta_google?.length ?? 0} anuncios`;
    }
    case 3: {
      const l = p.output_leads;
      return `${l?.leads_calificados?.length ?? 0} leads calificados de ${l?.total_analizados ?? "?"}`;
    }
    case 4: {
      const pr = p.output_propuesta;
      return `${pr?.solucion_propuesta?.entregables_clave?.length ?? 0} entregables · ${pr?.inversion_y_precios?.moneda ?? "—"}`;
    }
    case 5: {
      const qc = p.output_construccion?.control_calidad;
      const avisos = qc?.avisos?.length ?? 0;
      return `Landing + flujo de ${qc?.nodos_flujo ?? "?"} nodos${avisos ? ` · ${avisos} aviso(s)` : ""}`;
    }
  }
}

function Cronometro({ inicio }: { inicio: number }) {
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const s = Math.max(0, Math.floor((ahora - inicio) / 1000));
  return <span className="font-mono tabular-nums">{Math.floor(s / 60)}:{String(s % 60).padStart(2, "0")}</span>;
}

export default function TarjetaAgente({ agente, proyecto, ejecutando, ocupado, seleccionada, onSeleccionar, onEjecutar }: {
  agente: Agente;
  proyecto: Proyecto | null;
  /** Timestamp de inicio si ESTE agente se está ejecutando. */
  ejecutando: number | null;
  /** Hay algún agente ejecutándose (se bloquean los demás botones). */
  ocupado: boolean;
  seleccionada: boolean;
  onSeleccionar: () => void;
  onEjecutar: () => void;
}) {
  const Icono = ICONOS[agente.numero];
  const completado = !!proyecto && tieneDatos(proyecto[agente.columna]);
  const pendientes = faltantes(agente, proyecto);
  const bloqueado = !completado && pendientes.length > 0;

  const estado = ejecutando
    ? { texto: "Ejecutando", clase: "text-fuchsia-300", icono: <Loader2 className="size-3.5 animate-spin" /> }
    : completado
      ? { texto: "Completado", clase: "text-emerald-300", icono: <CheckCircle2 className="size-3.5" /> }
      : bloqueado
        ? { texto: "Bloqueado", clase: "text-slate-500", icono: <Lock className="size-3.5" /> }
        : { texto: "Listo para ejecutar", clase: "text-purple-300", icono: <Circle className="size-3.5" /> };

  return (
    <article
      onClick={() => completado && onSeleccionar()}
      className={cx(
        "group flex h-full flex-col rounded-2xl border p-4 transition",
        completado && "cursor-pointer",
        ejecutando
          ? "pulso-neon border-fuchsia-400 bg-fuchsia-950/30"
          : seleccionada
            ? "border-fuchsia-400 bg-gradient-to-b from-purple-900/40 to-panel shadow-lg shadow-fuchsia-950/50"
            : completado
              ? "border-purple-500/40 bg-panel hover:border-purple-400"
              : "border-borde bg-panel/60",
      )}
    >
      <div className="mb-3 flex items-start justify-between">
        <div
          className={cx(
            "grid size-10 place-items-center rounded-xl",
            completado || ejecutando ? "bg-gradient-to-br from-purple-500 to-fuchsia-600 text-white" : "bg-white/5 text-purple-300",
          )}
        >
          <Icono className="size-5" />
        </div>
        <code className="rounded-md border border-borde bg-black/40 px-2 py-0.5 text-xs text-fuchsia-300">{agente.comando}</code>
      </div>

      <h3 className="font-semibold text-white">
        {agente.numero}. {agente.nombre}
      </h3>
      <p className="mt-1 text-sm text-slate-400">{agente.frase}</p>

      <div className={cx("mt-3 flex items-center gap-1.5 text-xs font-medium", estado.clase)}>
        {estado.icono}
        {estado.texto}
        {ejecutando && (
          <span className="ml-auto text-fuchsia-200">
            <Cronometro inicio={ejecutando} /> <span className="text-slate-500">/ {agente.duracion}</span>
          </span>
        )}
      </div>
      {completado && proyecto && !ejecutando && <p className="mt-1 text-xs text-slate-500">{resumen(agente, proyecto)}</p>}
      {bloqueado && (
        <p className="mt-1 text-xs text-slate-500">Requiere: {pendientes.map((a) => `${a.numero}. ${a.nombre}`).join(", ")}</p>
      )}

      <div className="mt-auto pt-4">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onEjecutar();
          }}
          disabled={!proyecto || ocupado || bloqueado}
          className={cx(
            "flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-40",
            completado
              ? "border border-purple-500/40 text-purple-200 hover:bg-purple-500/10"
              : "bg-gradient-to-r from-purple-600 to-fuchsia-600 text-white shadow-lg shadow-fuchsia-950/50 hover:brightness-110",
          )}
        >
          {ejecutando ? (
            <Loader2 className="size-4 animate-spin" />
          ) : completado ? (
            <RotateCcw className="size-4" />
          ) : (
            <Play className="size-4" />
          )}
          {ejecutando ? "Ejecutando…" : completado ? "Re-ejecutar" : "Ejecutar"}
        </button>
      </div>
    </article>
  );
}
