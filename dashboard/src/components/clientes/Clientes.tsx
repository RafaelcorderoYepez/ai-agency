"use client";

import { AlertTriangle, Briefcase, CircleDollarSign, ClipboardCheck, Download, Loader2, LogOut, RefreshCw, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { hoyISO } from "@/lib/crm/contacto";
import { formatoMoneda } from "@/lib/diagnostico/precios";
import { ESTADOS_CLIENTE, resumenPagos, type ClienteConPagos, type EstadoCliente } from "@/lib/clientes/tipos";
import { SelectorIdioma, useT } from "@/lib/i18n/idioma";
import type { ProyectoResumen } from "@/lib/tipos";
import { fechaCorta } from "../crm/comunes";
import { NavPrincipal } from "../crm/Crm";
import { INPUT_NEON } from "../diagnostico/estilosConsultor";
import { cx } from "../ui";
import { COLOR_ESTADO_CLIENTE, EtiquetaEstadoCliente } from "./comunes";
import FichaCliente from "./FichaCliente";

const EN_CURSO = (c: ClienteConPagos) => c.estado !== "terminado";

/** Suma por moneda (los clientes pueden ser de países distintos). */
function porMoneda(items: { monto: number; moneda: string | null }[]) {
  const m = new Map<string, number>();
  for (const i of items) m.set(i.moneda || "USD", (m.get(i.moneda || "USD") ?? 0) + i.monto);
  return [...m.entries()].filter(([, v]) => v > 0);
}

export default function Clientes() {
  const router = useRouter();
  const t = useT();
  const c = t.clientes;
  const [clientes, setClientes] = useState<ClienteConPagos[] | null>(null);
  const [proyectos, setProyectos] = useState<ProyectoResumen[]>([]);
  const [abiertoId, setAbiertoId] = useState<string | null>(useSearchParams().get("cliente"));
  const [sep, setSep] = useState<"," | ";">(",");
  const [filtroEstado, setFiltroEstado] = useState<EstadoCliente | null>(null);
  const [error, setError] = useState<string | null>(null);

  const alLogin = useCallback(() => router.replace("/login?siguiente=%2Fclientes"), [router]);

  const cargar = useCallback(async () => {
    try {
      const [rc, rp] = await Promise.all([fetch("/api/clientes", { cache: "no-store" }), fetch("/api/proyectos", { cache: "no-store" })]);
      if (rc.status === 401 || rp.status === 401) return alLogin();
      const [jc, jp] = await Promise.all([rc.json(), rp.json()]);
      if (rp.ok) setProyectos(jp);
      if (!rc.ok) throw new Error(jc.error ?? `Error ${rc.status}`);
      setClientes(jc);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
      setClientes((x) => x ?? []);
    }
  }, [alLogin]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    cargar();
    // Preferencia de separador del CSV (Excel en español suele necesitar ";").
    if (localStorage.getItem("clientes:sep") === ";") setSep(";");
  }, [cargar]);

  const nombreProyecto = useCallback((id: number) => proyectos.find((p) => p.id === id)?.nicho_objetivo ?? `#${id}`, [proyectos]);
  const hoy = hoyISO();
  const todos = useMemo(() => clientes ?? [], [clientes]);
  const pagosPendientes = todos.filter(EN_CURSO).flatMap((x) => x.pagos.filter((p) => p.estado === "pendiente").map((p) => ({ ...p, moneda: p.moneda ?? x.moneda })));
  const vencidos = pagosPendientes.filter((p) => p.fecha_vencimiento && p.fecha_vencimiento < hoy);
  const porCobrar = porMoneda(pagosPendientes.map((p) => ({ monto: Number(p.monto), moneda: p.moneda })));

  const kpis = [
    { titulo: c.kpiActivos, valor: String(todos.filter(EN_CURSO).length), icono: Briefcase },
    { titulo: c.kpiOnboarding, valor: String(todos.filter((x) => x.estado === "onboarding").length), icono: ClipboardCheck },
    { titulo: c.kpiPorCobrar, valor: porCobrar.length ? porCobrar.map(([m, v]) => formatoMoneda(v, m)).join(" · ") : "—", icono: CircleDollarSign },
    { titulo: c.kpiVencidos, valor: String(vencidos.length), icono: AlertTriangle, alerta: vencidos.length > 0 },
  ];

  const abierto = todos.find((x) => x.id === abiertoId) ?? null;
  const visibles = filtroEstado ? todos.filter((x) => x.estado === filtroEstado) : todos;

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-borde bg-fondo/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-4 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="grid size-10 place-items-center rounded-xl bg-gradient-to-br from-purple-500 to-fuchsia-600 shadow-lg shadow-fuchsia-900/50">
              <Briefcase className="size-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg leading-tight font-bold text-white">{c.titulo}</h1>
              <p className="text-xs text-purple-300/70">{c.subtitulo}</p>
            </div>
          </div>
          <NavPrincipal activa="clientes" />
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <SelectorIdioma variante="neon" />
            <button type="button" onClick={cargar} className="grid size-10 place-items-center rounded-xl border border-borde text-purple-200 transition hover:border-purple-400" title={t.comun.recargar}>
              <RefreshCw className="size-4" />
            </button>
            <button
              type="button"
              onClick={async () => {
                await fetch("/api/diagnostico/sesion", { method: "DELETE" });
                router.replace("/login");
              }}
              className="grid size-10 place-items-center rounded-xl border border-borde text-purple-200 transition hover:border-purple-400"
              title={t.comun.cerrarSesion}
            >
              <LogOut className="size-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1600px] flex-1 px-6 py-6">
        {error && (
          <div className="mb-5 flex items-start gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm break-words text-rose-200">
            <span className="flex-1">{error}</span>
            <button type="button" onClick={() => setError(null)} aria-label={t.comun.cerrar}>
              <X className="size-4" />
            </button>
          </div>
        )}

        <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {kpis.map(({ titulo, valor, icono: Icono, alerta }) => (
            <div key={titulo} className={cx("rounded-2xl border bg-panel/80 p-4", alerta ? "border-rose-500/50" : "border-borde")}>
              <div className="flex items-center justify-between text-xs text-purple-300">
                {titulo}
                <Icono className={cx("size-4", alerta ? "text-rose-400" : "text-fuchsia-400")} />
              </div>
              <p className="mt-1.5 truncate text-2xl font-bold text-white tabular-nums" title={valor}>
                {clientes ? valor : "–"}
              </p>
            </div>
          ))}
        </div>

        {/* Una tarjeta por estado: cuántos clientes y valor de sus contratos. Al pulsarla filtra la tabla. */}
        <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
          {ESTADOS_CLIENTE.map((estado) => {
            const enEstado = todos.filter((x) => x.estado === estado);
            const valor = porMoneda(enEstado.map((x) => ({ monto: Number(x.monto_total ?? 0), moneda: x.moneda })));
            const activo = filtroEstado === estado;
            return (
              <button
                key={estado}
                type="button"
                aria-pressed={activo}
                onClick={() => setFiltroEstado(activo ? null : estado)}
                className={cx(
                  "rounded-2xl border bg-panel/80 p-3 text-left transition hover:border-purple-400",
                  activo ? "border-fuchsia-400 ring-1 ring-fuchsia-400/50" : "border-borde",
                  !enEstado.length && "opacity-60",
                )}
              >
                <span className={cx("inline-flex rounded-full border px-2 py-0.5 text-[11px]", COLOR_ESTADO_CLIENTE[estado])}>{c.estados[estado]}</span>
                <p className="mt-2 text-2xl font-bold text-white tabular-nums">{clientes ? enEstado.length : "–"}</p>
                <p className="truncate text-[11px] text-slate-400 tabular-nums" title={valor.map(([m, v]) => formatoMoneda(v, m)).join(" · ")}>
                  {valor.length ? valor.map(([m, v]) => formatoMoneda(v, m)).join(" · ") : "—"}
                </p>
              </button>
            );
          })}
        </div>

        <div className="mb-4 flex flex-wrap items-center justify-end gap-2">
          {filtroEstado && (
            <button type="button" onClick={() => setFiltroEstado(null)} className="mr-auto inline-flex items-center gap-1.5 rounded-full border border-fuchsia-400/60 bg-fuchsia-500/10 px-3 py-1 text-xs text-fuchsia-200">
              {c.filtrando(c.estados[filtroEstado])} <X className="size-3.5" />
            </button>
          )}
          <label className="flex items-center gap-2 text-xs text-slate-400">
            {c.separador}
            <select
              value={sep}
              onChange={(e) => {
                const v = e.target.value as "," | ";";
                setSep(v);
                localStorage.setItem("clientes:sep", v);
              }}
              className={cx(INPUT_NEON, "h-9 w-auto bg-panel py-1")}
            >
              <option value="," className="bg-panel">{c.sepComa}</option>
              <option value=";" className="bg-panel">{c.sepPuntoComa}</option>
            </select>
          </label>
          <a
            href={`/api/pagos/csv?sep=${encodeURIComponent(sep)}`}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-borde px-3 text-sm text-purple-200 transition hover:border-purple-400 hover:bg-purple-500/10"
          >
            <Download className="size-4" /> {c.exportarCsv}
          </a>
        </div>

        {!clientes ? (
          <div className="flex justify-center py-20 text-purple-300">
            <Loader2 className="size-6 animate-spin" />
          </div>
        ) : !todos.length ? (
          <div className="rounded-2xl border border-dashed border-purple-500/40 p-12 text-center text-slate-400">
            <Briefcase className="mx-auto mb-3 size-8 text-fuchsia-400" />
            {c.vacio}
          </div>
        ) : (
          <section className="overflow-hidden rounded-2xl border border-borde bg-panel/80">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-borde text-xs text-purple-300 uppercase">
                  <tr>
                    <th className="px-4 py-3 font-medium">{c.colCliente}</th>
                    <th className="px-4 py-3 font-medium">{c.colEstado}</th>
                    <th className="px-4 py-3 font-medium">{c.colOnboarding}</th>
                    <th className="px-4 py-3 text-right font-medium">{c.colContrato}</th>
                    <th className="px-4 py-3 font-medium">{c.colCobrado}</th>
                    <th className="px-4 py-3 font-medium">{c.colVence}</th>
                  </tr>
                </thead>
                <tbody>
                  {!visibles.length && (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-sm text-slate-500">
                        {c.sinEnEstado}
                      </td>
                    </tr>
                  )}
                  {visibles.map((x) => {
                    const r = resumenPagos(x.pagos);
                    const tareas = x.onboarding ?? [];
                    const hechas = tareas.filter((y) => y.hecho).length;
                    const proximo = x.pagos.filter((p) => p.estado === "pendiente" && p.fecha_vencimiento).sort((a, b) => a.fecha_vencimiento!.localeCompare(b.fecha_vencimiento!))[0];
                    const moneda = x.moneda || "USD";
                    return (
                      <tr key={x.id} onClick={() => setAbiertoId(x.id)} className="cursor-pointer border-b border-borde/50 align-top transition hover:bg-white/[0.03]">
                        <td className="max-w-72 px-4 py-3">
                          <button type="button" className="text-left font-medium text-white hover:underline">{x.nombre_negocio}</button>
                          <p className="truncate text-xs text-slate-500">{nombreProyecto(x.proyecto_id)}</p>
                        </td>
                        <td className="px-4 py-3">
                          <EtiquetaEstadoCliente estado={x.estado} />
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="h-1.5 w-20 overflow-hidden rounded-full bg-black/40">
                              <div className="h-full rounded-full bg-gradient-to-r from-purple-500 to-fuchsia-500" style={{ width: `${tareas.length ? (hechas / tareas.length) * 100 : 0}%` }} />
                            </div>
                            <span className="text-xs text-slate-400 tabular-nums">
                              {hechas}/{tareas.length}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right font-semibold whitespace-nowrap text-white tabular-nums">{x.monto_total != null ? formatoMoneda(Number(x.monto_total), moneda) : "—"}</td>
                        <td className="px-4 py-3 text-xs whitespace-nowrap">
                          <span className="text-emerald-300 tabular-nums">{formatoMoneda(r.pagado, moneda)}</span> <span className="text-slate-500">({r.pct}%)</span>
                        </td>
                        <td className="px-4 py-3 text-xs whitespace-nowrap">
                          {proximo ? (
                            <span className={proximo.fecha_vencimiento! < hoy ? "text-rose-300" : "text-slate-300"}>
                              {proximo.fecha_vencimiento! < hoy ? `${c.vencido} · ` : ""}
                              {fechaCorta(proximo.fecha_vencimiento!, t.locale)} · {formatoMoneda(Number(proximo.monto), proximo.moneda ?? moneda)}
                            </span>
                          ) : (
                            <span className="text-slate-600">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>

      {abierto && (
        <FichaCliente
          key={abierto.id}
          cliente={abierto}
          proyectoNombre={nombreProyecto(abierto.proyecto_id)}
          onCerrar={() => setAbiertoId(null)}
          onActualizado={(x) => setClientes((cs) => (cs ?? []).map((y) => (y.id === x.id ? x : y)))}
          onEliminado={(id) => {
            setAbiertoId(null);
            setClientes((cs) => (cs ?? []).filter((y) => y.id !== id));
          }}
          onSesionCaducada={alLogin}
        />
      )}
    </div>
  );
}
