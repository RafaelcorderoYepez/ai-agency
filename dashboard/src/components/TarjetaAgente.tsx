"use client";

import { Briefcase, CheckCircle2, Circle, ClipboardList, ExternalLink, Hammer, Loader2, Lock, PenLine, Play, RotateCcw, Search, Users } from "lucide-react";
import { useEffect, useState, type ComponentType } from "react";
import { faltantes, tieneDatos, type Agente, type NumeroAgente, type SubAgente } from "@/lib/agentes";
import { useT } from "@/lib/i18n/idioma";
import type { Textos } from "@/lib/i18n/es";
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
function resumen(agente: Agente, p: Proyecto, t: Textos["tarjeta"]): string | null {
  switch (agente.numero) {
    case 1: {
      const r = p.output_research;
      return t.resumen1(r?.dolores_principales?.length ?? 0, r?.competidores_analizados?.length ?? 0);
    }
    case 2: {
      const c = p.output_copy;
      return t.resumen2(c?.secuencia_cold_email?.length ?? 0, c?.anuncios_meta_google?.length ?? 0);
    }
    case 3: {
      const l = p.output_leads;
      return t.resumen3(l?.leads_calificados?.length ?? 0, l?.total_analizados ?? "?");
    }
    case 4: {
      const pr = p.output_propuesta;
      return t.resumen4(pr?.solucion_propuesta?.entregables_clave?.length ?? 0, pr?.inversion_y_precios?.moneda ?? "—");
    }
    case 5: {
      const qc = p.output_construccion?.control_calidad;
      return t.resumen5(qc?.nodos_flujo ?? "?", qc?.avisos?.length ?? 0);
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

/** Acción secundaria dentro de la tarjeta del agente padre (ej. 5.2 Configurador Diagnóstico en el Agente 5). */
function BloqueSubagente({ sub, proyecto, ejecutando, ocupado, onEjecutar }: {
  sub: SubAgente;
  proyecto: Proyecto | null;
  ejecutando: number | null;
  ocupado: boolean;
  onEjecutar: () => void;
}) {
  const t = useT();
  const completado = !!proyecto && tieneDatos(proyecto[sub.columna]);
  const pendientes = faltantes(sub, proyecto);
  const bloqueado = !completado && pendientes.length > 0;
  return (
    <div className="mt-4 rounded-xl border border-borde bg-black/20 p-3" onClick={(e) => e.stopPropagation()}>
      <div className="flex items-center gap-2 text-xs">
        <ClipboardList className="size-3.5 text-fuchsia-300" />
        <span className="font-medium text-slate-200">
          {sub.numero} {t.agentes[sub.numero].nombre}
        </span>
        <span className={cx("ml-auto flex items-center gap-1", ejecutando ? "text-fuchsia-300" : completado ? "text-emerald-300" : "text-slate-500")}>
          {ejecutando ? (
            <>
              <Loader2 className="size-3 animate-spin" /> <Cronometro inicio={ejecutando} />
            </>
          ) : completado ? (
            <CheckCircle2 className="size-3" />
          ) : bloqueado ? (
            <Lock className="size-3" />
          ) : null}
        </span>
      </div>
      {bloqueado && <p className="mt-1 text-[11px] text-slate-500">{t.tarjeta.requiere}: {pendientes.map((a) => `${a.numero}. ${t.agentes[a.numero].nombre}`).join(", ")}</p>}
      <div className="mt-2.5 flex flex-col gap-2">
        {completado && proyecto && (
          <a
            href={`/diagnostico/${proyecto.id}`}
            target="_blank"
            rel="noopener"
            className="flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-purple-600 to-fuchsia-600 px-3 py-1.5 text-xs font-medium text-white shadow-lg shadow-fuchsia-950/50 hover:brightness-110"
          >
            <ExternalLink className="size-3.5" /> {t.tarjeta.abrirDiagnostico}
          </a>
        )}
        <button
          type="button"
          onClick={onEjecutar}
          disabled={!proyecto || ocupado || bloqueado}
          className="flex items-center justify-center gap-2 rounded-lg border border-purple-500/40 px-3 py-1.5 text-xs text-purple-200 transition hover:bg-purple-500/10 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {ejecutando ? <Loader2 className="size-3.5 animate-spin" /> : completado ? <RotateCcw className="size-3.5" /> : <Play className="size-3.5" />}
          {ejecutando ? t.tarjeta.generandoConfig : completado ? t.tarjeta.regenerarConfig : t.tarjeta.generarConfig}
        </button>
      </div>
    </div>
  );
}

export default function TarjetaAgente({ agente, proyecto, ejecutando, ocupado, seleccionada, onSeleccionar, onEjecutar, subagente }: {
  agente: Agente;
  proyecto: Proyecto | null;
  /** Timestamp de inicio si ESTE agente se está ejecutando. */
  ejecutando: number | null;
  /** Hay algún agente ejecutándose (se bloquean los demás botones). */
  ocupado: boolean;
  seleccionada: boolean;
  onSeleccionar: () => void;
  onEjecutar: () => void;
  subagente?: { agente: SubAgente; ejecutando: number | null; onEjecutar: () => void };
}) {
  const t = useT();
  const tt = t.tarjeta;
  const Icono = ICONOS[agente.numero];
  const completado = !!proyecto && tieneDatos(proyecto[agente.columna]);
  const pendientes = faltantes(agente, proyecto);
  const bloqueado = !completado && pendientes.length > 0;

  const estado = ejecutando
    ? { texto: tt.ejecutando, clase: "text-fuchsia-300", icono: <Loader2 className="size-3.5 animate-spin" /> }
    : completado
      ? { texto: tt.completado, clase: "text-emerald-300", icono: <CheckCircle2 className="size-3.5" /> }
      : bloqueado
        ? { texto: tt.bloqueado, clase: "text-slate-500", icono: <Lock className="size-3.5" /> }
        : { texto: tt.listo, clase: "text-purple-300", icono: <Circle className="size-3.5" /> };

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
        {agente.numero}. {t.agentes[agente.numero].nombre}
      </h3>
      <p className="mt-1 text-sm text-slate-400">{t.agentes[agente.numero].frase}</p>

      <div className={cx("mt-3 flex items-center gap-1.5 text-xs font-medium", estado.clase)}>
        {estado.icono}
        {estado.texto}
        {ejecutando && (
          <span className="ml-auto text-fuchsia-200">
            <Cronometro inicio={ejecutando} /> <span className="text-slate-500">/ {agente.duracion}</span>
          </span>
        )}
      </div>
      {completado && proyecto && !ejecutando && <p className="mt-1 text-xs text-slate-500">{resumen(agente, proyecto, tt)}</p>}
      {bloqueado && (
        <p className="mt-1 text-xs text-slate-500">{tt.requiere}: {pendientes.map((a) => `${a.numero}. ${t.agentes[a.numero].nombre}`).join(", ")}</p>
      )}

      {subagente && (
        <BloqueSubagente sub={subagente.agente} proyecto={proyecto} ejecutando={subagente.ejecutando} ocupado={ocupado} onEjecutar={subagente.onEjecutar} />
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
          {ejecutando ? tt.ejecutandoBoton : completado ? tt.reejecutar : tt.ejecutar}
        </button>
      </div>
    </article>
  );
}
