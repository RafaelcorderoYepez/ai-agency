"use client";

import { ChevronRight, Loader2, LogOut, RefreshCw, Sparkles, Store } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { AGENTES, agentePorComando, SUBAGENTE_DIAGNOSTICO, tieneDatos, type Ejecutable, type IdAgente, type NumeroAgente } from "@/lib/agentes";
import { SelectorIdioma, useT } from "@/lib/i18n/idioma";
import type { Proyecto, ProyectoResumen, RespuestaAgente } from "@/lib/tipos";
import BarraComandos, { type LineaLog } from "./BarraComandos";
import { NavPrincipal } from "./crm/Crm";
import { LogoMalla } from "./ui";
import ModalNuevoProyecto from "./ModalNuevoProyecto";
import OfertaVendedorModal from "./OfertaVendedor";
import SelectorProyecto from "./SelectorProyecto";
import TarjetaAgente from "./TarjetaAgente";
import VisorEntregable from "./visores/VisorEntregable";

const CLAVE_ACTIVO = "agencia:proyectoActivo";

export default function Dashboard() {
  const router = useRouter();
  const t = useT();
  const td = t.dashboard;
  const nombre = useCallback((a: Ejecutable) => t.agentes[a.numero].nombre, [t]);
  const [proyectos, setProyectos] = useState<ProyectoResumen[]>([]);
  const [activoId, setActivoId] = useState<number | null>(null);
  const [proyecto, setProyecto] = useState<Proyecto | null>(null);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [ejecutando, setEjecutando] = useState<{ numero: IdAgente; inicio: number } | null>(null);
  const [seleccionado, setSeleccionado] = useState<NumeroAgente | null>(null);
  const [modalAbierto, setModalAbierto] = useState(false);
  const [ofertaAbierta, setOfertaAbierta] = useState(false);
  const [nombreVendedor, setNombreVendedor] = useState<string | null>(null);
  const [log, setLog] = useState<LineaLog[]>([]);
  const idLog = useRef(0);

  const escribir = useCallback((tipo: LineaLog["tipo"], texto: string) => {
    idLog.current += 1;
    const linea: LineaLog = { id: idLog.current, tipo, texto, hora: new Date().toLocaleTimeString("es") };
    setLog((l) => [...l.slice(-60), linea]);
  }, []);

  const cargarLista = useCallback(async (): Promise<ProyectoResumen[]> => {
    const res = await fetch("/api/proyectos", { cache: "no-store" });
    const datos = await res.json();
    if (!res.ok) throw new Error(datos.error ?? `Error ${res.status}`);
    setProyectos(datos);
    return datos;
  }, []);

  const cargarProyecto = useCallback(async (id: number, elegirVisor = false) => {
    const res = await fetch(`/api/proyectos/${id}`, { cache: "no-store" });
    const datos = await res.json();
    if (!res.ok) throw new Error(datos.error ?? `Error ${res.status}`);
    setProyecto(datos);
    if (elegirVisor) {
      // Abre el último entregable disponible.
      const ultimo = [...AGENTES].reverse().find((a) => tieneDatos(datos[a.columna]));
      setSeleccionado(ultimo?.numero ?? null);
    }
  }, []);

  // Carga inicial: lista de proyectos + último proyecto activo (localStorage).
  useEffect(() => {
    (async () => {
      try {
        const lista = await cargarLista();
        const guardado = Number(localStorage.getItem(CLAVE_ACTIVO));
        const inicial = lista.find((p) => p.id === guardado)?.id ?? lista[0]?.id ?? null;
        setActivoId(inicial);
      } catch (e) {
        setErrorCarga((e as Error).message);
      } finally {
        setCargando(false);
      }
    })();
  }, [cargarLista]);

  // Al cambiar de proyecto, carga todos sus outputs.
  useEffect(() => {
    if (activoId == null) return;
    localStorage.setItem(CLAVE_ACTIVO, String(activoId));
    (async () => {
      try {
        await cargarProyecto(activoId, true);
      } catch (e) {
        setErrorCarga((e as Error).message);
      }
    })();
  }, [activoId, cargarProyecto]);

  // Modo vendedor: nombre de la empresa de la ficha del proyecto activo (null = modo agencia).
  useEffect(() => {
    if (activoId == null) return;
    let vivo = true;
    fetch(`/api/proyectos/${activoId}/oferta`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => vivo && setNombreVendedor(d?.oferta?.nombre_comercial ?? null))
      .catch(() => vivo && setNombreVendedor(null));
    return () => {
      vivo = false;
    };
  }, [activoId]);

  const refrescar = useCallback(async () => {
    if (activoId == null) return;
    try {
      await Promise.all([cargarLista(), cargarProyecto(activoId)]);
      setErrorCarga(null);
    } catch (e) {
      setErrorCarga((e as Error).message);
    }
  }, [activoId, cargarLista, cargarProyecto]);

  const llamarAgente = useCallback(
    async (agente: Ejecutable, proyectoId: number, forzar: boolean): Promise<{ status: number; datos: RespuestaAgente }> => {
      const res = await fetch(`/api/agentes/${agente.numero}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ proyecto_id: proyectoId, forzar }),
      });
      let datos: RespuestaAgente;
      try {
        datos = await res.json();
      } catch {
        datos = { ok: false, error: td.respuestaInvalida(res.status) };
      }
      return { status: res.status, datos };
    },
    [td],
  );

  /** Huella de la columna de resultado del agente (null si no hay dato o la consulta falla). */
  const huellaDe = useCallback(async (agente: Ejecutable, proyectoId: number): Promise<{ huella: string | null; ok: boolean }> => {
    try {
      const r = await fetch(`/api/proyectos/${proyectoId}/huella`, { cache: "no-store" });
      if (!r.ok) return { huella: null, ok: false };
      const j = (await r.json()) as { huellas?: Record<string, string | null> };
      return { huella: j.huellas?.[agente.columna] ?? null, ok: true };
    } catch {
      return { huella: null, ok: false };
    }
  }, []);

  /** Tras perder la conexión del navegador, espera a que cambie el resultado del agente (hasta 15 min). */
  const esperarResultado = useCallback(
    async (agente: Ejecutable, proyectoId: number, antes: string | null): Promise<boolean> => {
      const limite = Date.now() + 15 * 60_000;
      let fallos = 0;
      while (Date.now() < limite && fallos < 6) {
        await new Promise((r) => setTimeout(r, 6000));
        const { huella, ok } = await huellaDe(agente, proyectoId);
        fallos = ok ? 0 : fallos + 1;
        if (ok && huella !== null && huella !== antes) return true;
      }
      return false;
    },
    [huellaDe],
  );

  const ejecutar = useCallback(
    async (agente: Ejecutable) => {
      if (!proyecto || ejecutando) return;
      const yaTiene = tieneDatos(proyecto[agente.columna]);
      if (
        yaTiene &&
        !confirm(td.confirmarReejecutar(nombre(agente), proyecto.id))
      ) {
        return;
      }

      const proyectoId = proyecto.id;
      setEjecutando({ numero: agente.numero, inicio: Date.now() });
      escribir("cmd", td.logEjecutando(agente.comando, nombre(agente), proyectoId, yaTiene));
      const t0 = Date.now();
      const { huella: huellaAntes, ok: huellaOk } = await huellaDe(agente, proyectoId);
      try {
        let status: number;
        let datos: RespuestaAgente;
        try {
          ({ status, datos } = await llamarAgente(agente, proyectoId, yaTiene));
        } catch (e) {
          // El navegador perdió la conexión (las ejecuciones largas pueden tardar minutos), pero el flujo de n8n sigue y
          // guarda su resultado: se espera a que cambie la columna del agente en vez de mostrar un error engañoso.
          if (!huellaOk) throw e;
          escribir("info", td.reconectando(nombre(agente)));
          const listo = await esperarResultado(agente, proyectoId, huellaAntes);
          const s = Math.round((Date.now() - t0) / 1000);
          if (!listo) {
            escribir("error", td.sinConfirmar(nombre(agente)));
            return;
          }
          status = 200;
          datos = { ok: true };
          escribir("ok", td.recuperado(nombre(agente), s));
          setSeleccionado("padre" in agente ? agente.padre : agente.numero);
          return;
        }

        // 409 = el flujo pide confirmación (estado inesperado o resultado previo): se ofrece forzar.
        if (status === 409 && !yaTiene && confirm(td.confirmarForzar(datos.error ?? ""))) {
          escribir("info", td.logReintentando);
          ({ status, datos } = await llamarAgente(agente, proyectoId, true));
        }

        const segundos = Math.round((Date.now() - t0) / 1000);
        if (datos.ok) {
          escribir("ok", td.logTermino(nombre(agente), segundos, datos.estado));
          // Un sub-agente abre el entregable de su agente padre.
          setSeleccionado("padre" in agente ? agente.padre : agente.numero);
          // Los leads nuevos del Prospectador pasan solos al CRM (la importación no duplica).
          if (agente.numero === 3) {
            try {
              const r = await fetch("/api/crm/importar", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ proyecto_id: proyectoId }),
              });
              const j = await r.json();
              escribir(r.ok ? "ok" : "error", r.ok ? t.crm.importadoAuto(j.nuevos) : `CRM: ${j.error}`);
            } catch (e) {
              escribir("error", `CRM: ${(e as Error).message}`);
            }
          }
        } else {
          escribir("error", td.logError(nombre(agente), status, datos.error ?? td.errorDesconocido));
        }
      } catch (e) {
        escribir("error", td.sinServidor((e as Error).message));
      } finally {
        setEjecutando(null);
        await refrescar();
      }
    },
    [proyecto, ejecutando, escribir, llamarAgente, huellaDe, esperarResultado, refrescar, td, nombre, t],
  );

  const onComando = useCallback(
    (texto: string) => {
      const comando = texto.trim().split(/\s+/)[0]?.toLowerCase() ?? "";
      if (!comando) return;
      if (comando === "/limpiar") return setLog([]);
      if (comando === "/ayuda" || comando === "/help") {
        escribir("cmd", texto);
        [...AGENTES, SUBAGENTE_DIAGNOSTICO].forEach((a) => escribir("info", `${a.comando.padEnd(12)} ${a.numero}. ${nombre(a)}: ${t.agentes[a.numero].frase}`));
        escribir("info", td.limpiarAyuda);
        return;
      }
      const agente = agentePorComando(comando);
      if (!agente) {
        escribir("cmd", texto);
        escribir("error", td.comandoDesconocido(comando));
        return;
      }
      if (!proyecto) return escribir("error", td.primeroProyecto);
      if (ejecutando) return escribir("error", td.yaEjecutando);
      ejecutar(agente);
    },
    [proyecto, ejecutando, ejecutar, escribir, td, t, nombre],
  );

  const onCreado = useCallback(
    async (nuevo: ProyectoResumen) => {
      setModalAbierto(false);
      escribir("ok", td.proyectoCreado(nuevo.id, nuevo.nicho_objetivo ?? ""));
      await cargarLista();
      setSeleccionado(null);
      setActivoId(nuevo.id);
    },
    [cargarLista, escribir, td],
  );

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-borde bg-fondo/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1500px] flex-wrap items-center gap-4 px-6 py-4">
          <div className="flex items-center gap-3">
            <LogoMalla />
            <div>
              <h1 className="text-lg leading-tight font-bold text-white">{td.titulo}</h1>
              <p className="text-xs text-slate-400">{td.subtitulo}</p>
            </div>
          </div>

          <NavPrincipal activa="agentes" />

          <div className="ml-auto flex flex-wrap items-center gap-3">
            <SelectorIdioma variante="neon" />
            <SelectorProyecto
              proyectos={proyectos}
              activoId={activoId}
              deshabilitado={!!ejecutando}
              onCambio={(id) => {
                setProyecto(null);
                setActivoId(id);
              }}
              onNuevo={() => setModalAbierto(true)}
            />
            <button
              type="button"
              onClick={refrescar}
              disabled={!activoId || !!ejecutando}
              className="grid size-10 place-items-center rounded-xl border border-borde text-slate-200 transition hover:border-emerald-400 disabled:opacity-40"
              title={td.refrescar}
            >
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

      <main className="mx-auto w-full max-w-[1500px] flex-1 px-6 pt-8 pb-36">
        {errorCarga && (
          <div className="mb-6 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {errorCarga}
          </div>
        )}

        {cargando ? (
          <div className="flex items-center gap-3 text-emerald-300">
            <Loader2 className="size-5 animate-spin" /> {td.cargando}
          </div>
        ) : !proyectos.length ? (
          <div className="mx-auto max-w-lg rounded-2xl border border-dashed border-emerald-500/40 p-10 text-center">
            <Sparkles className="mx-auto mb-4 size-8 text-cyan-400" />
            <p className="mb-5 text-slate-300">{td.sinProyectos}</p>
            <button
              type="button"
              onClick={() => setModalAbierto(true)}
              className="rounded-xl bg-emerald-500 hover:bg-emerald-400 px-5 py-2.5 font-medium text-malla-tinta"
            >
              {td.nuevoProyecto}
            </button>
          </div>
        ) : (
          <>
            {proyecto && (
              <div className="mb-6 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="font-mono text-sm text-emerald-400">#{proyecto.id}</span>
                <h2 className="text-2xl font-semibold text-white">{proyecto.nicho_objetivo}</h2>
                <span className="rounded-full border border-cyan-500/40 bg-cyan-500/10 px-3 py-0.5 font-mono text-xs text-cyan-200">
                  {proyecto.estado ?? td.sinEstado}
                </span>
                <button
                  type="button"
                  onClick={() => setOfertaAbierta(true)}
                  className="flex items-center gap-1.5 rounded-full border border-emerald-500/50 bg-emerald-500/10 px-3 py-0.5 text-xs text-emerald-200 hover:border-emerald-400 hover:bg-emerald-500/20 hover:text-white"
                >
                  <Store className="size-3.5" />
                  {nombreVendedor ? t.ofertaVendedor.modoVendedor(nombreVendedor) : t.ofertaVendedor.modoAgencia}
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
              {AGENTES.map((agente, i) => (
                <div key={agente.numero} className="relative">
                  <TarjetaAgente
                    agente={agente}
                    proyecto={proyecto}
                    ejecutando={ejecutando?.numero === agente.numero ? ejecutando.inicio : null}
                    ocupado={!!ejecutando}
                    seleccionada={seleccionado === agente.numero}
                    onSeleccionar={() => setSeleccionado(agente.numero)}
                    onEjecutar={() => ejecutar(agente)}
                    subagente={
                      agente.numero === SUBAGENTE_DIAGNOSTICO.padre
                        ? {
                            agente: SUBAGENTE_DIAGNOSTICO,
                            ejecutando: ejecutando?.numero === SUBAGENTE_DIAGNOSTICO.numero ? ejecutando.inicio : null,
                            onEjecutar: () => ejecutar(SUBAGENTE_DIAGNOSTICO),
                          }
                        : undefined
                    }
                  />
                  {i < AGENTES.length - 1 && (
                    <ChevronRight className="absolute top-1/2 -right-4 z-10 hidden size-4 -translate-y-1/2 text-emerald-500/60 xl:block" />
                  )}
                </div>
              ))}
            </div>

            <div className="mt-8">
              <VisorEntregable proyecto={proyecto} numero={seleccionado} />
            </div>
          </>
        )}
      </main>

      <BarraComandos log={log} ocupado={!!ejecutando} onComando={onComando} />

      {ofertaAbierta && proyecto && (
        <OfertaVendedorModal
          proyectoId={proyecto.id}
          onCerrar={() => setOfertaAbierta(false)}
          onGuardada={(oferta) => {
            setNombreVendedor(oferta?.nombre_comercial ?? null);
            setOfertaAbierta(false);
          }}
        />
      )}
      {modalAbierto && <ModalNuevoProyecto onCerrar={() => setModalAbierto(false)} onCreado={onCreado} />}
    </div>
  );
}
