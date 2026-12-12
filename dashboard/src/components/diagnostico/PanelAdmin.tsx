"use client";

import { ArrowUpRight, FileText, Inbox, Loader2, LogOut, RefreshCw, Send, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { importe } from "@/lib/diagnostico/precios";
import { ESTADOS_DIAGNOSTICO, type Diagnostico, type EstadoDiagnostico, type RespuestaConfig } from "@/lib/diagnostico/tipos";
import { SelectorIdioma, useIdioma, useT } from "@/lib/i18n/idioma";
import type { ProyectoResumen } from "@/lib/tipos";
import { NavPrincipal } from "../crm/Crm";
import { cx, LogoMalla } from "../ui";
import Cargando from "./Cargando";
import Detalle from "./Detalle";
import { BOTON_NEON, EtiquetaEstado, INPUT_NEON } from "./estilosConsultor";
import { EnlaceInvalido, useProyectoId, type ParamsDiagnostico } from "./ParamsProyecto";

// Filtros de la lista en una fila: INPUT_NEON trae w-full, que le ganaría a w-auto y apilaría los selectores.
const SELECT_FILTRO = cx(INPUT_NEON.replace("w-full ", ""), "h-10 w-auto bg-panel");

export default function PanelAdmin({ params }: { params: ParamsDiagnostico }) {
  const proyectoId = useProyectoId(params);
  return proyectoId ? <Consola proyectoId={proyectoId} /> : <EnlaceInvalido />;
}

function Consola({ proyectoId }: { proyectoId: number }) {
  const router = useRouter();
  const t = useT();
  const a = t.admin;
  const { idioma } = useIdioma();
  const [proyecto, setProyecto] = useState<RespuestaConfig | null>(null);
  const [proyectos, setProyectos] = useState<ProyectoResumen[]>([]);
  const [lista, setLista] = useState<Diagnostico[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<EstadoDiagnostico | "todos">("todos");
  // ?diag=<id> (enlace desde el CRM) abre directamente ese diagnóstico.
  const [abiertoId, setAbiertoId] = useState<string | null>(useSearchParams().get("diag"));

  // Sesión caducada: el proxy protege la página, pero las APIs pueden responder 401 más tarde.
  const alLogin = useCallback(() => router.replace(`/login?siguiente=${encodeURIComponent(`/diagnostico/${proyectoId}/admin`)}`), [router, proyectoId]);

  const cargar = useCallback(async () => {
    setError(null);
    try {
      const [rc, rl, rp] = await Promise.all([
        fetch(`/api/diagnostico/${proyectoId}/config`, { cache: "no-store" }),
        fetch(`/api/diagnostico/${proyectoId}/envios`, { cache: "no-store" }),
        fetch("/api/proyectos", { cache: "no-store" }),
      ]);
      if (rl.status === 401) return alLogin();
      const [jc, jl, jp] = await Promise.all([rc.json(), rl.json(), rp.json()]);
      if (!rc.ok) throw new Error(jc.error ?? `Error ${rc.status}`);
      setProyecto(jc);
      if (rp.ok) setProyectos(jp);
      if (!rl.ok) throw new Error(jl.error ?? `Error ${rl.status}`);
      setLista(jl);
    } catch (e) {
      setError((e as Error).message);
      setLista((l) => l ?? []);
    }
  }, [proyectoId, alLogin]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    cargar();
  }, [cargar]);

  const filtrados = useMemo(() => (lista ?? []).filter((d) => filtro === "todos" || d.estado === filtro), [lista, filtro]);
  const abierto = lista?.find((d) => d.id === abiertoId) ?? null;
  const cfg = proyecto ? (idioma === "en" ? proyecto.config_en : proyecto.config) : null;

  const salir = async () => {
    await fetch("/api/diagnostico/sesion", { method: "DELETE" });
    router.replace("/login");
  };

  // Mismo marcado que el fallback de la página hasta tener datos (evita desajustes de hidratación).
  if (!proyecto && !error) return <Cargando />;

  const kpis = [
    { titulo: a.totalLeads, valor: lista?.length ?? 0, icono: Inbox },
    { titulo: a.nuevos, valor: lista?.filter((d) => d.estado === "nuevo").length ?? 0, icono: Sparkles },
    { titulo: a.enviadas, valor: lista?.filter((d) => d.estado === "propuesta_enviada").length ?? 0, icono: Send },
  ];

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-borde bg-fondo/85 backdrop-blur-xl print:hidden">
        <div className="mx-auto flex max-w-[1500px] flex-wrap items-center gap-4 px-6 py-4">
          <div className="flex items-center gap-3">
            <LogoMalla />
            <div>
              <h1 className="text-lg leading-tight font-bold text-white">{a.titulo}</h1>
              <p className="text-xs text-slate-400">{cfg ? `${cfg.branding.subtitulo_header} · ${a.proyecto(proyectoId)}` : a.proyecto(proyectoId)}</p>
            </div>
          </div>
          <NavPrincipal />
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <SelectorIdioma variante="neon" />
            <Link href={`/diagnostico/${proyectoId}`} target="_blank" className={BOTON_NEON}>
              {a.verSurvey} <ArrowUpRight className="size-3.5" />
            </Link>
            <button type="button" onClick={salir} className="grid size-10 place-items-center rounded-xl border border-borde text-slate-200 transition hover:border-emerald-400" title={t.comun.cerrarSesion}>
              <LogOut className="size-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1500px] flex-1 px-6 py-8 print:max-w-none print:p-0">
        {error && (
          <p className="mb-6 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm break-words text-rose-200 print:hidden">{error}</p>
        )}
        {proyecto && (proyecto.es_generica || !proyecto.tiene_en) && (
          <p className="mb-6 rounded-xl border border-amber-500/40 bg-amber-500/5 px-4 py-3 text-sm text-amber-200 print:hidden">
            {proyecto.es_generica ? a.genericaAviso : a.sinIngles}
          </p>
        )}

        {abierto && proyecto ? (
          <Detalle
            key={abierto.id}
            diagnostico={abierto}
            proyecto={proyecto}
            onVolver={() => setAbiertoId(null)}
            onGuardado={(d) => setLista((l) => (l ?? []).map((x) => (x.id === d.id ? d : x)))}
            onSesionCaducada={alLogin}
          />
        ) : (
          <>
            <div className="mb-6 flex flex-wrap items-end gap-3">
              <div>
                <h2 className="text-2xl font-semibold text-white">{a.recibidos}</h2>
                <p className="mt-1 text-sm text-slate-400">{proyecto?.nicho_objetivo ?? "…"}</p>
              </div>
              <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
                <select
                  aria-label={a.proyectoSel}
                  value={proyectoId}
                  onChange={(e) => router.push(`/diagnostico/${e.target.value}/admin`)}
                  className={cx(SELECT_FILTRO, "max-w-xs")}
                >
                  {!proyectos.some((p) => p.id === proyectoId) && <option value={proyectoId}>#{proyectoId}</option>}
                  {proyectos.map((p) => (
                    <option key={p.id} value={p.id} className="bg-panel">
                      #{p.id} · {p.nicho_objetivo}
                    </option>
                  ))}
                </select>
                <select aria-label={a.estadoSel} value={filtro} onChange={(e) => setFiltro(e.target.value as typeof filtro)} className={SELECT_FILTRO}>
                  <option value="todos" className="bg-panel">{a.todos}</option>
                  {ESTADOS_DIAGNOSTICO.map((e) => (
                    <option key={e} value={e} className="bg-panel">
                      {t.estados[e]}
                    </option>
                  ))}
                </select>
                <button type="button" onClick={cargar} className="grid size-10 place-items-center rounded-xl border border-borde text-slate-200 transition hover:border-emerald-400" title={t.comun.recargar}>
                  <RefreshCw className="size-4" />
                </button>
              </div>
            </div>

            <div className="mb-6 grid gap-4 sm:grid-cols-3">
              {kpis.map(({ titulo, valor, icono: Icono }) => (
                <div key={titulo} className="rounded-2xl border border-borde bg-panel/80 p-5">
                  <div className="flex items-center justify-between text-xs text-emerald-300">
                    {titulo}
                    <Icono className="size-4 text-cyan-400" />
                  </div>
                  <p className="mt-2 text-3xl font-bold text-white tabular-nums">{lista ? valor : "–"}</p>
                </div>
              ))}
            </div>

            <section className="overflow-hidden rounded-2xl border border-borde bg-panel/80">
              {!lista ? (
                <div className="flex justify-center py-16 text-emerald-300">
                  <Loader2 className="size-6 animate-spin" />
                </div>
              ) : !filtrados.length ? (
                <div className="py-16 text-center text-sm text-slate-500">
                  <FileText className="mx-auto mb-3 size-8 text-emerald-500/50" />
                  {lista.length ? a.ningunoEstado : a.sinDiagnosticos}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-borde text-xs text-emerald-300 uppercase">
                      <tr>
                        <th className="px-4 py-3 font-medium">{a.fecha}</th>
                        <th className="px-4 py-3 font-medium">{a.cliente}</th>
                        <th className="px-4 py-3 font-medium">{a.negocio}</th>
                        <th className="px-4 py-3 font-medium">{a.servicios}</th>
                        <th className="px-4 py-3 text-right font-medium">{a.estimado}</th>
                        <th className="px-4 py-3 font-medium">{a.estadoSel}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filtrados.map((d) => (
                        <tr key={d.id} onClick={() => setAbiertoId(d.id)} className="cursor-pointer border-b border-borde/50 transition hover:bg-white/[0.03]">
                          <td className="px-4 py-3 whitespace-nowrap text-slate-500">{new Date(d.created_at).toLocaleDateString(t.locale)}</td>
                          <td className="px-4 py-3">
                            <button type="button" className="text-left font-medium text-white hover:underline">{d.datos_cliente?.nombre}</button>
                            <p className="text-xs text-slate-500">{d.datos_cliente?.email}</p>
                            {d.respuestas_survey?.canal && <p className="mt-0.5 text-[11px] text-cyan-300/80">{a.canalEntrada[d.respuestas_survey.canal]}</p>}
                          </td>
                          <td className="px-4 py-3 text-slate-300">{d.respuestas_survey?.negocio?.nombre_negocio}</td>
                          <td className="px-4 py-3 text-xs text-slate-400">
                            {[d.respuestas_survey?.solicita_web && a.web, d.respuestas_survey?.solicita_automatizacion && a.automatizacion].filter(Boolean).join(" + ")}
                          </td>
                          <td className="px-4 py-3 text-right font-semibold whitespace-nowrap text-white tabular-nums">
                            {d.precio_calculado != null ? importe(Number(d.precio_calculado), d.moneda ?? proyecto?.config.branding.moneda ?? "USD") : "—"}
                          </td>
                          <td className="px-4 py-3">
                            <EtiquetaEstado estado={d.estado} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
