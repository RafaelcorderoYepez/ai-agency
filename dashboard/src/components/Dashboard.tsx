"use client";

import { ChevronRight, Loader2, RefreshCw, Sparkles } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { AGENTES, agentePorComando, tieneDatos, type Agente, type NumeroAgente } from "@/lib/agentes";
import type { Proyecto, ProyectoResumen, RespuestaAgente } from "@/lib/tipos";
import BarraComandos, { type LineaLog } from "./BarraComandos";
import ModalNuevoProyecto from "./ModalNuevoProyecto";
import SelectorProyecto from "./SelectorProyecto";
import TarjetaAgente from "./TarjetaAgente";
import VisorEntregable from "./visores/VisorEntregable";

const CLAVE_ACTIVO = "agencia:proyectoActivo";

export default function Dashboard() {
  const [proyectos, setProyectos] = useState<ProyectoResumen[]>([]);
  const [activoId, setActivoId] = useState<number | null>(null);
  const [proyecto, setProyecto] = useState<Proyecto | null>(null);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [ejecutando, setEjecutando] = useState<{ numero: NumeroAgente; inicio: number } | null>(null);
  const [seleccionado, setSeleccionado] = useState<NumeroAgente | null>(null);
  const [modalAbierto, setModalAbierto] = useState(false);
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
    async (agente: Agente, proyectoId: number, forzar: boolean): Promise<{ status: number; datos: RespuestaAgente }> => {
      const res = await fetch(`/api/agentes/${agente.numero}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ proyecto_id: proyectoId, forzar }),
      });
      let datos: RespuestaAgente;
      try {
        datos = await res.json();
      } catch {
        datos = { ok: false, error: `Respuesta inválida (HTTP ${res.status})` };
      }
      return { status: res.status, datos };
    },
    [],
  );

  const ejecutar = useCallback(
    async (agente: Agente) => {
      if (!proyecto || ejecutando) return;
      const yaTiene = tieneDatos(proyecto[agente.columna]);
      if (
        yaTiene &&
        !confirm(
          `${agente.nombre} ya tiene resultado en el proyecto #${proyecto.id}.\n\n` +
            "Re-ejecutarlo sobrescribe ese resultado (y consume créditos de API). ¿Continuar?",
        )
      ) {
        return;
      }

      const proyectoId = proyecto.id;
      setEjecutando({ numero: agente.numero, inicio: Date.now() });
      escribir("cmd", `${agente.comando} → ${agente.nombre} sobre proyecto #${proyectoId}${yaTiene ? " (forzar)" : ""}…`);
      const t0 = Date.now();
      try {
        let { status, datos } = await llamarAgente(agente, proyectoId, yaTiene);

        // 409 = el flujo pide confirmación (estado inesperado o resultado previo): se ofrece forzar.
        if (status === 409 && !yaTiene && confirm(`n8n indica:\n\n${datos.error}\n\n¿Forzar la ejecución?`)) {
          escribir("info", "Reintentando con forzar…");
          ({ status, datos } = await llamarAgente(agente, proyectoId, true));
        }

        const segundos = Math.round((Date.now() - t0) / 1000);
        if (datos.ok) {
          escribir("ok", `✓ ${agente.nombre} terminó en ${segundos} s${datos.estado ? ` · estado: ${datos.estado}` : ""}`);
          setSeleccionado(agente.numero);
        } else {
          escribir("error", `✗ ${agente.nombre} (HTTP ${status}): ${datos.error ?? "error desconocido"}`);
        }
      } catch (e) {
        escribir("error", `✗ No se pudo contactar al servidor del dashboard: ${(e as Error).message}`);
      } finally {
        setEjecutando(null);
        await refrescar();
      }
    },
    [proyecto, ejecutando, escribir, llamarAgente, refrescar],
  );

  const onComando = useCallback(
    (texto: string) => {
      const comando = texto.trim().split(/\s+/)[0]?.toLowerCase() ?? "";
      if (!comando) return;
      if (comando === "/limpiar") return setLog([]);
      if (comando === "/ayuda" || comando === "/help") {
        escribir("cmd", texto);
        AGENTES.forEach((a) => escribir("info", `${a.comando.padEnd(12)} ${a.numero}. ${a.nombre}: ${a.frase}`));
        escribir("info", "/limpiar     borra esta consola");
        return;
      }
      const agente = agentePorComando(comando);
      if (!agente) {
        escribir("cmd", texto);
        escribir("error", `Comando desconocido: ${comando}. Escribe /ayuda.`);
        return;
      }
      if (!proyecto) return escribir("error", "Primero crea o selecciona un proyecto.");
      if (ejecutando) return escribir("error", "Ya hay un agente ejecutándose; espera a que termine.");
      ejecutar(agente);
    },
    [proyecto, ejecutando, ejecutar, escribir],
  );

  const onCreado = useCallback(
    async (nuevo: ProyectoResumen) => {
      setModalAbierto(false);
      escribir("ok", `✓ Proyecto #${nuevo.id} creado: "${nuevo.nicho_objetivo}". Siguiente paso: /research`);
      await cargarLista();
      setSeleccionado(null);
      setActivoId(nuevo.id);
    },
    [cargarLista, escribir],
  );

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-borde bg-fondo/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1500px] flex-wrap items-center gap-4 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="grid size-10 place-items-center rounded-xl bg-gradient-to-br from-purple-500 to-fuchsia-600 shadow-lg shadow-fuchsia-900/50">
              <Sparkles className="size-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg leading-tight font-bold text-white">Tu Agencia dentro de la IA</h1>
              <p className="text-xs text-purple-300/70">Pipeline de 5 agentes · n8n + Claude + Supabase</p>
            </div>
          </div>

          <div className="ml-auto flex flex-wrap items-center gap-3">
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
              className="grid size-10 place-items-center rounded-xl border border-borde text-purple-200 transition hover:border-purple-400 disabled:opacity-40"
              title="Refrescar desde Supabase"
            >
              <RefreshCw className="size-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1500px] flex-1 px-6 pt-8 pb-72">
        {errorCarga && (
          <div className="mb-6 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {errorCarga}
          </div>
        )}

        {cargando ? (
          <div className="flex items-center gap-3 text-purple-300">
            <Loader2 className="size-5 animate-spin" /> Cargando proyectos…
          </div>
        ) : !proyectos.length ? (
          <div className="mx-auto max-w-lg rounded-2xl border border-dashed border-purple-500/40 p-10 text-center">
            <Sparkles className="mx-auto mb-4 size-8 text-fuchsia-400" />
            <p className="mb-5 text-slate-300">Aún no hay proyectos. Crea el primero indicando un nicho.</p>
            <button
              type="button"
              onClick={() => setModalAbierto(true)}
              className="rounded-xl bg-gradient-to-r from-purple-600 to-fuchsia-600 px-5 py-2.5 font-medium text-white"
            >
              Nuevo proyecto
            </button>
          </div>
        ) : (
          <>
            {proyecto && (
              <div className="mb-6 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="font-mono text-sm text-purple-400">#{proyecto.id}</span>
                <h2 className="text-2xl font-semibold text-white">{proyecto.nicho_objetivo}</h2>
                <span className="rounded-full border border-fuchsia-500/40 bg-fuchsia-500/10 px-3 py-0.5 font-mono text-xs text-fuchsia-200">
                  {proyecto.estado ?? "sin estado"}
                </span>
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
                  />
                  {i < AGENTES.length - 1 && (
                    <ChevronRight className="absolute top-1/2 -right-4 z-10 hidden size-4 -translate-y-1/2 text-purple-500/60 xl:block" />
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

      {modalAbierto && <ModalNuevoProyecto onCerrar={() => setModalAbierto(false)} onCreado={onCreado} />}
    </div>
  );
}
