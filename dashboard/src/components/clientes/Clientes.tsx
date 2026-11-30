"use client";

import { AlertTriangle, Briefcase, ChevronDown, CircleDollarSign, ClipboardCheck, Download, Loader2, LogOut, RefreshCw, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { hoyISO } from "@/lib/crm/contacto";
import { importe } from "@/lib/diagnostico/precios";
import { ESTADOS_CLIENTE, resumenPagos, type ClienteConPagos, type EstadoCliente, type Pago } from "@/lib/clientes/tipos";
import { SelectorIdioma, useT } from "@/lib/i18n/idioma";
import type { ProyectoResumen } from "@/lib/tipos";
import { fechaCorta } from "../crm/comunes";
import { NavPrincipal } from "../crm/Crm";
import { INPUT_NEON } from "../diagnostico/estilosConsultor";
import { cx, LogoMalla } from "../ui";
import { COLOR_ESTADO_CLIENTE, EtiquetaEstadoCliente } from "./comunes";
import FichaCliente from "./FichaCliente";

const EN_CURSO = (c: ClienteConPagos) => c.estado !== "terminado";

interface TiposCambio {
  base: "USD";
  fecha: string;
  /** 1 USD = N unidades de cada moneda. */
  tasas: Record<string, number>;
}

/** Equivalente aproximado en USD; null si no hay tasa para esa moneda. */
const enUSD = (monto: number, moneda: string | null, tc: TiposCambio | null) => {
  const tasa = tc?.tasas[moneda || "USD"];
  return tasa ? monto / tasa : null;
};
const usd = (v: number) => `≈ ${importe(v, "USD", 0)}`;
/** Total aproximado en USD de varias monedas (null si falta alguna tasa). */
const totalUSD = (items: [string, number][], tc: TiposCambio | null) => {
  let s = 0;
  for (const [m, v] of items) {
    const x = enUSD(v, m, tc);
    if (x == null) return null;
    s += x;
  }
  return s;
};

/** Máximo de monedas que caben en una tarjeta; el resto se resume en "+N más" (detalle completo al desplegar). */
const MAX_MONEDAS = 3;
function lineasMoneda(items: [string, number][], masTexto: (n: number) => string, tc: TiposCambio | null): { lineas: string[]; titulo: string } {
  // Se ordena por su valor en USD (comparar 4.000.000 COP con 1.800.000 CLP en bruto no tiene sentido).
  const peso = ([m, v]: [string, number]) => enUSD(v, m, tc) ?? 0;
  const orden = [...items].sort((a, b) => peso(b) - peso(a));
  const todas = orden.map(([m, v]) => importe(v, m));
  const lineas = todas.length > MAX_MONEDAS ? [...todas.slice(0, MAX_MONEDAS - 1), masTexto(todas.length - (MAX_MONEDAS - 1))] : todas;
  return { lineas, titulo: todas.join("\n") };
}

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
  const [detalle, setDetalle] = useState<"porCobrar" | "vencidos" | null>(null);
  const [tc, setTc] = useState<TiposCambio | null>(null);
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
    // Tipo de cambio para los totales aproximados en USD (si falla, simplemente no se muestran).
    fetch("/api/tipos-cambio", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => j?.tasas && setTc(j))
      .catch(() => {});
    // Preferencia de separador del CSV (Excel en español suele necesitar ";").
    if (localStorage.getItem("clientes:sep") === ";") setSep(";");
  }, [cargar]);

  const nombreProyecto = useCallback((id: number) => proyectos.find((p) => p.id === id)?.nicho_objetivo ?? `#${id}`, [proyectos]);
  const hoy = hoyISO();
  const todos = useMemo(() => clientes ?? [], [clientes]);
  // Criterio de "por cobrar": los hitos pendientes siempre; las mensualidades pendientes solo si vencen hasta
  // dentro de 30 días (las futuras no inflan la cifra). Las vencidas entran siempre porque su fecha es anterior a hoy.
  const limiteMensualidad = new Date(Date.parse(hoy) + 30 * 86_400_000).toISOString().slice(0, 10);
  const cuentaPorCobrar = (p: Pago) => p.estado === "pendiente" && (p.tipo !== "mensualidad" || (!!p.fecha_vencimiento && p.fecha_vencimiento <= limiteMensualidad));
  const pagosPendientes = todos.filter(EN_CURSO).flatMap((x) => x.pagos.filter(cuentaPorCobrar).map((p) => ({ ...p, moneda: p.moneda ?? x.moneda })));
  const vencidos = pagosPendientes.filter((p) => p.fecha_vencimiento && p.fecha_vencimiento < hoy);
  const porCobrar = porMoneda(pagosPendientes.map((p) => ({ monto: Number(p.monto), moneda: p.moneda })));

  const usdPorCobrar = totalUSD(porCobrar, tc);
  const usdVencidos = totalUSD(porMoneda(vencidos.map((p) => ({ monto: Number(p.monto), moneda: p.moneda }))), tc);

  // Detalle "Por cobrar": lo pendiente de cada cliente en su moneda.
  const filasPorCobrar = todos
    .filter(EN_CURSO)
    .map((x) => {
      const pend = x.pagos.filter(cuentaPorCobrar);
      const porMon = porMoneda(pend.map((p) => ({ monto: Number(p.monto), moneda: p.moneda ?? x.moneda })));
      const proximo = pend.filter((p) => p.fecha_vencimiento).sort((a, b) => a.fecha_vencimiento!.localeCompare(b.fecha_vencimiento!))[0];
      return { cliente: x, pagos: pend.length, porMon, usd: totalUSD(porMon, tc), proximo };
    })
    .filter((f) => f.pagos > 0)
    .sort((a, b) => (b.usd ?? 0) - (a.usd ?? 0));

  // Detalle "Pagos vencidos": cada pago, del más antiguo al más reciente.
  const filasVencidos = todos
    .filter(EN_CURSO)
    .flatMap((x) => x.pagos.filter((p) => p.estado === "pendiente" && p.fecha_vencimiento && p.fecha_vencimiento < hoy).map((p) => ({ cliente: x, pago: p, moneda: p.moneda ?? x.moneda })))
    .sort((a, b) => a.pago.fecha_vencimiento!.localeCompare(b.pago.fecha_vencimiento!));
  const diasDesde = (iso: string) => Math.round((Date.parse(hoy) - Date.parse(iso)) / 86_400_000);

  const kpis = [
    { titulo: c.kpiActivos, valor: String(todos.filter(EN_CURSO).length), icono: Briefcase },
    { titulo: c.kpiOnboarding, valor: String(todos.filter((x) => x.estado === "onboarding").length), icono: ClipboardCheck },
    {
      titulo: c.kpiPorCobrar,
      // Una línea por moneda (máximo 3, el resto como "+N más"): así no se desborda la tarjeta.
      valor: porCobrar.length ? lineasMoneda(porCobrar, c.masMonedas, tc).lineas : "—",
      detalleMonedas: lineasMoneda(porCobrar, c.masMonedas, tc).titulo,
      sub: porCobrar.length > 0 && usdPorCobrar != null ? usd(usdPorCobrar) : null,
      icono: CircleDollarSign,
      detalle: "porCobrar" as const,
    },
    {
      titulo: c.kpiVencidos,
      valor: String(vencidos.length),
      sub: vencidos.length && usdVencidos != null ? usd(usdVencidos) : null,
      icono: AlertTriangle,
      alerta: vencidos.length > 0,
      detalle: "vencidos" as const,
    },
  ];

  const abierto = todos.find((x) => x.id === abiertoId) ?? null;
  const visibles = filtroEstado ? todos.filter((x) => x.estado === filtroEstado) : todos;

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-borde bg-fondo/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-4 px-6 py-4">
          <div className="flex items-center gap-3">
            <LogoMalla />
            <div>
              <h1 className="text-lg leading-tight font-bold text-white">{c.titulo}</h1>
              <p className="text-xs text-slate-400">{c.subtitulo}</p>
            </div>
          </div>
          <NavPrincipal activa="clientes" />
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <SelectorIdioma variante="neon" />
            <button type="button" onClick={cargar} className="grid size-10 place-items-center rounded-xl border border-borde text-slate-200 transition hover:border-emerald-400" title={t.comun.recargar}>
              <RefreshCw className="size-4" />
            </button>
            <button
              type="button"
              onClick={async () => {
                await fetch("/api/diagnostico/sesion", { method: "DELETE" });
                router.replace("/login");
              }}
              className="grid size-10 place-items-center rounded-xl border border-borde text-slate-200 transition hover:border-emerald-400"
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
          {kpis.map(({ titulo, valor, sub, icono: Icono, alerta, detalle: d, ...resto }) => {
            const abierto = !!d && detalle === d;
            const contenido = (
              <>
                <div className="flex items-center justify-between text-xs text-emerald-300">
                  {titulo}
                  <span className="flex items-center gap-1">
                    <Icono className={cx("size-4", alerta ? "text-rose-400" : "text-cyan-400")} />
                    {d && <ChevronDown className={cx("size-4 text-slate-500 transition", abierto && "rotate-180")} />}
                  </span>
                </div>
                {Array.isArray(valor) ? (
                  <div
                    title={"detalleMonedas" in resto ? String(resto.detalleMonedas) : undefined}
                    className={cx("mt-1.5 font-bold text-white tabular-nums", valor.length > 1 ? "space-y-0.5 text-lg leading-tight" : "text-2xl")}
                  >
                    {clientes ? valor.map((v) => <p key={v} className="break-words">{v}</p>) : "–"}
                  </div>
                ) : (
                  <p className="mt-1.5 text-2xl font-bold text-white tabular-nums">{clientes ? valor : "–"}</p>
                )}
                {sub && <p className="text-xs text-slate-400 tabular-nums">{sub}</p>}
              </>
            );
            const clase = cx("rounded-2xl border bg-panel/80 p-4 text-left", alerta ? "border-rose-500/50" : "border-borde", abierto && "border-cyan-400 ring-1 ring-cyan-400/50");
            return d ? (
              <button key={titulo} type="button" aria-expanded={abierto} onClick={() => setDetalle(abierto ? null : d)} className={cx(clase, "transition hover:border-emerald-400")}>
                {contenido}
              </button>
            ) : (
              <div key={titulo} className={clase}>
                {contenido}
              </div>
            );
          })}
        </div>

        {/* Detalle desplegable de "Por cobrar" o "Pagos vencidos": qué cliente debe cuánto, en su moneda. */}
        {detalle && (
          <section className="mb-5 flex max-h-[28rem] flex-col overflow-hidden rounded-2xl border border-cyan-400/40 bg-panel/80">
            <header className="flex items-center justify-between gap-2 border-b border-borde px-4 py-3">
              <h2 className="text-sm font-semibold tracking-wide text-slate-200 uppercase">{detalle === "porCobrar" ? c.detallePorCobrar : c.detalleVencidos}</h2>
              <button type="button" onClick={() => setDetalle(null)} className="text-slate-400 hover:text-white" aria-label={t.comun.cerrar}>
                <X className="size-4" />
              </button>
            </header>
            {/* Altura máxima con scroll propio: 15 o 50 filas no empujan el resto de la página. */}
            <div className="min-h-0 flex-1 overflow-auto">
              <table className="w-full text-left text-sm">
                <thead className="sticky top-0 border-b border-borde bg-panel text-xs text-emerald-300 uppercase">
                  {detalle === "porCobrar" ? (
                    <tr>
                      <th className="px-4 py-2.5 font-medium">{c.colCliente}</th>
                      <th className="px-4 py-2.5 text-right font-medium">{c.colPagosPend}</th>
                      <th className="px-4 py-2.5 text-right font-medium">{c.pendiente}</th>
                      <th className="px-4 py-2.5 text-right font-medium">≈ USD</th>
                      <th className="px-4 py-2.5 font-medium">{c.colVence}</th>
                    </tr>
                  ) : (
                    <tr>
                      <th className="px-4 py-2.5 font-medium">{c.colCliente}</th>
                      <th className="px-4 py-2.5 font-medium">{c.concepto}</th>
                      <th className="px-4 py-2.5 text-right font-medium">{c.monto}</th>
                      <th className="px-4 py-2.5 text-right font-medium">≈ USD</th>
                      <th className="px-4 py-2.5 font-medium">{c.vence}</th>
                    </tr>
                  )}
                </thead>
                <tbody>
                  {detalle === "porCobrar" &&
                    (filasPorCobrar.length ? (
                      filasPorCobrar.map((f) => (
                        <tr key={f.cliente.id} onClick={() => setAbiertoId(f.cliente.id)} className="cursor-pointer border-b border-borde/50 hover:bg-white/[0.03]">
                          <td className="px-4 py-2.5 font-medium text-white">{f.cliente.nombre_negocio}</td>
                          <td className="px-4 py-2.5 text-right text-slate-400 tabular-nums">{f.pagos}</td>
                          <td className="px-4 py-2.5 text-right font-semibold whitespace-nowrap text-amber-300 tabular-nums">{f.porMon.map(([m, v]) => importe(v, m)).join(" · ")}</td>
                          <td className="px-4 py-2.5 text-right whitespace-nowrap text-slate-400 tabular-nums">{f.usd != null ? usd(f.usd).replace("≈ ", "") : "—"}</td>
                          <td className="px-4 py-2.5 text-xs whitespace-nowrap">
                            {f.proximo ? (
                              <span className={f.proximo.fecha_vencimiento! < hoy ? "text-rose-300" : "text-slate-300"}>
                                {f.proximo.fecha_vencimiento! < hoy ? `${c.vencido} · ` : ""}
                                {fechaCorta(f.proximo.fecha_vencimiento!, t.locale)}
                              </span>
                            ) : (
                              <span className="text-slate-600">—</span>
                            )}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={5} className="px-4 py-8 text-center text-sm text-slate-500">{c.sinPendientes}</td>
                      </tr>
                    ))}
                  {detalle === "vencidos" &&
                    (filasVencidos.length ? (
                      filasVencidos.map((f) => (
                        <tr key={f.pago.id} onClick={() => setAbiertoId(f.cliente.id)} className="cursor-pointer border-b border-borde/50 hover:bg-white/[0.03]">
                          <td className="px-4 py-2.5 font-medium text-white">{f.cliente.nombre_negocio}</td>
                          <td className="px-4 py-2.5 text-slate-300">{f.pago.concepto}</td>
                          <td className="px-4 py-2.5 text-right font-semibold whitespace-nowrap text-rose-300 tabular-nums">{importe(Number(f.pago.monto), f.moneda || "USD")}</td>
                          <td className="px-4 py-2.5 text-right whitespace-nowrap text-slate-400 tabular-nums">
                            {(() => {
                              const v = enUSD(Number(f.pago.monto), f.moneda, tc);
                              return v != null ? usd(v).replace("≈ ", "") : "—";
                            })()}
                          </td>
                          <td className="px-4 py-2.5 text-xs whitespace-nowrap text-rose-300">
                            {fechaCorta(f.pago.fecha_vencimiento!, t.locale)} · {c.haceDias(diasDesde(f.pago.fecha_vencimiento!))}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={5} className="px-4 py-8 text-center text-sm text-slate-500">{c.sinVencidos}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
            <p className="border-t border-borde px-4 py-2 text-[11px] text-slate-500">{tc ? c.notaCambio(tc.fecha) : c.sinCambio}</p>
          </section>
        )}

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
                  "rounded-2xl border bg-panel/80 p-3 text-left transition hover:border-emerald-400",
                  activo ? "border-cyan-400 ring-1 ring-cyan-400/50" : "border-borde",
                  !enEstado.length && "opacity-60",
                )}
              >
                <span className={cx("inline-flex rounded-full border px-2 py-0.5 text-[11px]", COLOR_ESTADO_CLIENTE[estado])}>{c.estados[estado]}</span>
                <p className="mt-2 text-2xl font-bold text-white tabular-nums">{clientes ? enEstado.length : "–"}</p>
                <div className="text-[11px] leading-snug text-slate-400 tabular-nums" title={lineasMoneda(valor, c.masMonedas, tc).titulo}>
                  {valor.length ? lineasMoneda(valor, c.masMonedas, tc).lineas.map((l) => <p key={l} className="break-words">{l}</p>) : "—"}
                </div>
                {valor.length > 1 && totalUSD(valor, tc) != null && <p className="text-[11px] text-slate-500 tabular-nums">{usd(totalUSD(valor, tc)!)}</p>}
              </button>
            );
          })}
        </div>

        <div className="mb-4 flex flex-wrap items-center justify-end gap-2">
          {filtroEstado && (
            <button type="button" onClick={() => setFiltroEstado(null)} className="mr-auto inline-flex items-center gap-1.5 rounded-full border border-cyan-400/60 bg-cyan-500/10 px-3 py-1 text-xs text-cyan-200">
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
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-borde px-3 text-sm text-slate-200 transition hover:border-emerald-400 hover:bg-emerald-500/10"
          >
            <Download className="size-4" /> {c.exportarCsv}
          </a>
        </div>

        {!clientes ? (
          <div className="flex justify-center py-20 text-emerald-300">
            <Loader2 className="size-6 animate-spin" />
          </div>
        ) : !todos.length ? (
          <div className="rounded-2xl border border-dashed border-emerald-500/40 p-12 text-center text-slate-400">
            <Briefcase className="mx-auto mb-3 size-8 text-cyan-400" />
            {c.vacio}
          </div>
        ) : (
          <section className="overflow-hidden rounded-2xl border border-borde bg-panel/80">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-borde text-xs text-emerald-300 uppercase">
                  <tr>
                    <th className="px-4 py-3 font-medium">{c.colCliente}</th>
                    <th className="px-4 py-3 font-medium">{c.colEstado}</th>
                    <th className="px-4 py-3 font-medium">{c.colOnboarding}</th>
                    <th className="px-4 py-3 text-right font-medium">{c.colContrato}</th>
                    <th className="px-4 py-3 font-medium">{c.colCobrado}</th>
                    <th className="px-4 py-3 text-right font-medium">{c.colPendiente}</th>
                    <th className="px-4 py-3 text-right font-medium">{c.colVencido}</th>
                    <th className="px-4 py-3 font-medium">{c.colVence}</th>
                  </tr>
                </thead>
                <tbody>
                  {!visibles.length && (
                    <tr>
                      <td colSpan={8} className="px-4 py-10 text-center text-sm text-slate-500">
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
                    // Pendiente = contrato − cobrado (sin monto de contrato, se usa la suma de sus pagos).
                    const pendiente = Math.max(0, (x.monto_total != null ? Number(x.monto_total) : r.total) - r.pagado);
                    const vencido = x.pagos
                      .filter((p) => p.estado === "pendiente" && p.fecha_vencimiento && p.fecha_vencimiento < hoy)
                      .reduce((s, p) => s + Number(p.monto), 0);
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
                              <div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-cyan-500" style={{ width: `${tareas.length ? (hechas / tareas.length) * 100 : 0}%` }} />
                            </div>
                            <span className="text-xs text-slate-400 tabular-nums">
                              {hechas}/{tareas.length}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right font-semibold whitespace-nowrap text-white tabular-nums">{x.monto_total != null ? importe(Number(x.monto_total), moneda) : "—"}</td>
                        <td className="px-4 py-3 text-xs whitespace-nowrap">
                          <span className="text-emerald-300 tabular-nums">{importe(r.pagado, moneda)}</span> <span className="text-slate-500">({r.pct}%)</span>
                        </td>
                        <td className={cx("px-4 py-3 text-right text-xs whitespace-nowrap tabular-nums", pendiente > 0 ? "font-semibold text-amber-300" : "text-slate-600")}>
                          {pendiente > 0 ? importe(pendiente, moneda) : "—"}
                        </td>
                        <td className={cx("px-4 py-3 text-right text-xs whitespace-nowrap tabular-nums", vencido > 0 ? "font-semibold text-rose-300" : "text-slate-600")}>
                          {vencido > 0 ? importe(vencido, moneda) : "—"}
                        </td>
                        <td className="px-4 py-3 text-xs whitespace-nowrap">
                          {proximo ? (
                            <span className={proximo.fecha_vencimiento! < hoy ? "text-rose-300" : "text-slate-300"}>
                              {proximo.fecha_vencimiento! < hoy ? `${c.vencido} · ` : ""}
                              {fechaCorta(proximo.fecha_vencimiento!, t.locale)} · {importe(Number(proximo.monto), proximo.moneda ?? moneda)}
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
