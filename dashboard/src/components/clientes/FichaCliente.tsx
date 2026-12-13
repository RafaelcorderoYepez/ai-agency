"use client";

import { Check, CircleDollarSign, Repeat, Hammer, Images, ClipboardCheck, Download, ExternalLink, FileText, Loader2, Plus, Save, Sparkles, Trash2, Wand2, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { hoyISO } from "@/lib/crm/contacto";
import { importe } from "@/lib/diagnostico/precios";
import { esPlanId, hablahoraDisponibleEn, PLAN_IDS, PLANES, precioEn } from "@/lib/hablahora/planes";
import {
  ESTADOS_CLIENTE,
  ESTADOS_PAGO,
  hitosDesdeCondiciones,
  resumenPagos,
  type ClienteConPagos,
  type EstadoCliente,
  type EstadoPago,
  type Pago,
  type TareaOnboarding,
  tareasHablahora,
  type TareaEstandar,
  type TareaHablahora,
} from "@/lib/clientes/tipos";
import type { Lead } from "@/lib/crm/tipos";
import { useT } from "@/lib/i18n/idioma";
import { BOTON_NEON, BOTON_PRIMARIO, INPUT_NEON } from "../diagnostico/estilosConsultor";
import { cx } from "../ui";
import PropuestaIA from "../crm/PropuestaIA";
import { EtiquetaEstadoCliente } from "./comunes";
import EntregablesCliente from "./EntregablesCliente";
import FotosCliente from "./FotosCliente";

type Formulario = Pick<
  ClienteConPagos,
  "estado" | "nombre_negocio" | "razon_social" | "identificador_fiscal" | "contacto_nombre" | "email" | "telefono" | "direccion" | "fecha_inicio" | "alcance" | "monto_total" | "moneda" | "condiciones_pago" | "notas" | "plan_hablahora" | "cuota_mensual" | "inicio_cuota"
>;
const CAMPOS: (keyof Formulario)[] = ["estado", "nombre_negocio", "razon_social", "identificador_fiscal", "contacto_nombre", "email", "telefono", "direccion", "fecha_inicio", "alcance", "monto_total", "moneda", "condiciones_pago", "notas", "plan_hablahora", "cuota_mensual", "inicio_cuota"];
const aFormulario = (c: ClienteConPagos) => Object.fromEntries(CAMPOS.map((k) => [k, c[k] ?? null])) as Formulario;

function Bloque({ titulo, icono, children, accion }: { titulo: string; icono?: React.ReactNode; children: React.ReactNode; accion?: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-borde bg-black/20 p-4">
      <header className="mb-3 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-xs font-semibold tracking-wide text-emerald-300 uppercase">
          {icono}
          {titulo}
        </h3>
        {accion}
      </header>
      {children}
    </section>
  );
}

function Campo({ etiqueta, children, ancho }: { etiqueta: string; children: React.ReactNode; ancho?: boolean }) {
  return (
    <label className={cx("block", ancho && "sm:col-span-2")}>
      <span className="mb-1 block text-xs text-slate-400">{etiqueta}</span>
      {children}
    </label>
  );
}

/** Fila editable de un pago: se guarda con su propio botón cuando hay cambios. */
function FilaPago({ pago, moneda, onGuardar, onEliminar }: { pago: Pago; moneda: string; onGuardar: (id: string, cambios: Partial<Pago>) => Promise<void>; onEliminar: (p: Pago) => void }) {
  const t = useT();
  const c = t.clientes;
  const [f, setF] = useState(pago);
  const [guardando, setGuardando] = useState(false);
  const sucio = JSON.stringify(f) !== JSON.stringify(pago);
  const vencido = f.estado === "pendiente" && !!f.fecha_vencimiento && f.fecha_vencimiento < hoyISO();
  // Pagado después de su vencimiento: cuántos días tarde (sirve para ver qué clientes suelen pagar con retraso).
  const diasRetraso =
    pago.estado === "pagado" && pago.fecha_pago && pago.fecha_vencimiento && pago.fecha_pago > pago.fecha_vencimiento
      ? Math.round((Date.parse(pago.fecha_pago) - Date.parse(pago.fecha_vencimiento)) / 86_400_000)
      : 0;
  const guardar = async (cambios: Partial<Pago>) => {
    setGuardando(true);
    await onGuardar(pago.id, cambios);
    setGuardando(false);
  };

  const mensualidad = pago.tipo === "mensualidad";
  return (
    <div className={cx("rounded-xl border p-3", vencido ? "border-rose-500/40 bg-rose-500/5" : f.estado === "pagado" ? "border-emerald-500/30 bg-emerald-500/5" : mensualidad ? "border-cyan-500/30 bg-cyan-500/5" : "border-borde bg-panel/60")}>
      {mensualidad && (
        <p className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-0.5 text-xs text-cyan-200">
          <Repeat className="size-3" aria-hidden="true" /> {pago.periodo ? c.mensualidadPeriodo(pago.periodo) : c.mensualidad}
        </p>
      )}
      <div className="grid gap-2 sm:grid-cols-[1fr_8rem_8rem]">
        <input aria-label={c.concepto} value={f.concepto} onChange={(e) => setF({ ...f, concepto: e.target.value })} className={INPUT_NEON} />
        <input aria-label={c.monto} type="number" min={0} step="any" value={f.monto} onChange={(e) => setF({ ...f, monto: Number(e.target.value) })} className={cx(INPUT_NEON, "text-right tabular-nums")} />
        <select aria-label={t.clientes.colEstado} value={f.estado} onChange={(e) => {
            const estado = e.target.value as EstadoPago;
            setF({ ...f, estado, fecha_pago: estado === "pagado" ? f.fecha_pago || hoyISO() : estado === "pendiente" ? null : f.fecha_pago });
          }} className={cx(INPUT_NEON, "bg-panel")}>
          {ESTADOS_PAGO.map((e) => (
            <option key={e} value={e} className="bg-panel">
              {c.estadosPago[e]}
            </option>
          ))}
        </select>
      </div>
      <div className="mt-2 grid gap-2 sm:grid-cols-4">
        <Campo etiqueta={vencido ? `${c.vence} · ${c.vencido}` : c.vence}>
          <input type="date" value={f.fecha_vencimiento ?? ""} onChange={(e) => setF({ ...f, fecha_vencimiento: e.target.value || null })} className={cx(INPUT_NEON, "[color-scheme:dark]")} />
        </Campo>
        <Campo etiqueta={c.fechaPago}>
          <input type="date" value={f.fecha_pago ?? ""} onChange={(e) => setF({ ...f, fecha_pago: e.target.value || null })} className={cx(INPUT_NEON, "[color-scheme:dark]")} />
        </Campo>
        <Campo etiqueta={c.metodo}>
          <input value={f.metodo ?? ""} onChange={(e) => setF({ ...f, metodo: e.target.value || null })} className={INPUT_NEON} />
        </Campo>
        <Campo etiqueta={c.referencia}>
          <input value={f.referencia ?? ""} onChange={(e) => setF({ ...f, referencia: e.target.value || null })} className={INPUT_NEON} />
        </Campo>
      </div>
      <div className="mt-2 flex items-center gap-2 text-xs">
        <span className="text-slate-500 tabular-nums">{importe(Number(f.monto) || 0, f.moneda || moneda)}</span>
        {diasRetraso > 0 && <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-amber-300">{c.pagadoConRetraso(diasRetraso)}</span>}
        <button type="button" onClick={() => onEliminar(pago)} className="ml-auto rounded-lg p-1.5 text-slate-500 hover:bg-rose-500/10 hover:text-rose-300" aria-label={c.confirmarEliminarPago(pago.concepto)}>
          <Trash2 className="size-4" />
        </button>
        {pago.estado === "pendiente" && !sucio && (
          <button type="button" onClick={() => guardar({ estado: "pagado" })} disabled={guardando} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 font-medium text-white hover:bg-emerald-500">
            <Check className="size-3.5" /> {c.marcarPagado}
          </button>
        )}
        {sucio && (
          <button type="button" onClick={() => guardar(f)} disabled={guardando} className={cx(BOTON_PRIMARIO, "px-2.5 py-1.5 text-xs")}>
            {guardando ? <Loader2 className="size-3.5 animate-spin" /> : <Save className="size-3.5" />} {c.guardar}
          </button>
        )}
      </div>
    </div>
  );
}

export default function FichaCliente({ cliente, proyectoNombre, onCerrar, onActualizado, onEliminado, onSesionCaducada }: {
  cliente: ClienteConPagos;
  proyectoNombre?: string;
  onCerrar: () => void;
  onActualizado: (c: ClienteConPagos) => void;
  onEliminado: (id: string) => void;
  onSesionCaducada: () => void;
}) {
  const t = useT();
  const c = t.clientes;
  const [form, setForm] = useState<Formulario>(() => aFormulario(cliente));
  const [nuevaTarea, setNuevaTarea] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);
  // Propuesta personalizada: vive en el lead (el cliente la hereda).
  const [lead, setLead] = useState<Lead | null>(null);
  const [verPropuesta, setVerPropuesta] = useState(false);
  const moneda = form.moneda || cliente.moneda || "USD";
  const $ = (n: number) => importe(n, moneda);

  const api = useCallback(
    async (url: string, init?: RequestInit) => {
      const res = await fetch(url, { ...init, headers: { "Content-Type": "application/json" }, cache: "no-store" });
      if (res.status === 401) {
        onSesionCaducada();
        throw new Error("401");
      }
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error ?? `Error ${res.status}`);
      return j;
    },
    [onSesionCaducada],
  );
  const fallo = useCallback((e: unknown) => {
    if ((e as Error).message !== "401") setAviso({ ok: false, texto: (e as Error).message });
  }, []);

  useEffect(() => {
    if (!cliente.lead_id) return;
    api(`/api/crm/leads/${cliente.lead_id}`)
      .then(setLead)
      .catch(() => setLead(null));
  }, [api, cliente.lead_id]);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && !verPropuesta && onCerrar();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onCerrar, verPropuesta]);

  const set = <K extends keyof Formulario>(k: K, v: Formulario[K]) => setForm((f) => ({ ...f, [k]: v }));
  const sinGuardar = JSON.stringify(form) !== JSON.stringify(aFormulario(cliente));

  const recargar = async () => onActualizado(await api(`/api/clientes/${cliente.id}`));

  const guardar = async () => {
    setGuardando(true);
    setAviso(null);
    try {
      const actualizado = await api(`/api/clientes/${cliente.id}`, { method: "PATCH", body: JSON.stringify(form) });
      onActualizado(actualizado);
      setForm(aFormulario(actualizado));
      setAviso({ ok: true, texto: c.guardado });
    } catch (e) {
      fallo(e);
    } finally {
      setGuardando(false);
    }
  };

  // Onboarding: se guarda al instante en cada cambio.
  const guardarOnboarding = async (onboarding: TareaOnboarding[]) => {
    onActualizado({ ...cliente, onboarding });
    try {
      onActualizado(await api(`/api/clientes/${cliente.id}`, { method: "PATCH", body: JSON.stringify({ onboarding }) }));
    } catch (e) {
      fallo(e);
    }
  };
  const tareas = cliente.onboarding ?? [];
  const faltantesHablahora = tareasHablahora(cliente.plan_hablahora).filter((id) => !tareas.some((x) => x.id === id));
  const hechas = tareas.filter((x) => x.hecho).length;
  const textoTarea = (x: TareaOnboarding) => x.texto ?? (c.tareas[x.id as TareaEstandar | TareaHablahora] || x.id);

  const guardarPago = async (id: string, cambios: Partial<Pago>) => {
    try {
      await api(`/api/pagos/${id}`, { method: "PATCH", body: JSON.stringify(cambios) });
      await recargar();
    } catch (e) {
      fallo(e);
    }
  };
  const eliminarPago = async (p: Pago) => {
    if (!confirm(c.confirmarEliminarPago(p.concepto))) return;
    try {
      await api(`/api/pagos/${p.id}`, { method: "DELETE" });
      await recargar();
    } catch (e) {
      fallo(e);
    }
  };
  const anadirPago = async () => {
    try {
      const resto = Math.max(0, Number(form.monto_total ?? 0) - resumenPagos(cliente.pagos).total);
      await api(`/api/clientes/${cliente.id}/pagos`, { method: "POST", body: JSON.stringify({ concepto: c.nuevoPago, monto: resto }) });
      await recargar();
    } catch (e) {
      fallo(e);
    }
  };

  // Sin pagos y con monto: genera los hitos desde las condiciones (guarda antes monto y condiciones).
  const [generando, setGenerando] = useState(false);
  const generarPagos = async () => {
    const total = Number(form.monto_total ?? 0);
    if (!total) return;
    setGenerando(true);
    setAviso(null);
    try {
      const actualizado = await api(`/api/clientes/${cliente.id}`, { method: "PATCH", body: JSON.stringify(form) });
      setForm(aFormulario(actualizado));
      const hoy = hoyISO();
      for (const [i, h] of hitosDesdeCondiciones(form.condiciones_pago, total).entries()) {
        await api(`/api/clientes/${cliente.id}/pagos`, {
          method: "POST",
          body: JSON.stringify({ concepto: h.concepto, monto: h.monto, moneda: form.moneda, fecha_vencimiento: i === 0 ? hoy : null }),
        });
      }
      await recargar();
    } catch (e) {
      fallo(e);
    } finally {
      setGenerando(false);
    }
  };

  // Suscripción HablaHora: las mensualidades se generan con lo ya guardado (el servidor lee la cuota y el inicio).
  const [generandoMens, setGenerandoMens] = useState(false);
  const generarMensualidades = async () => {
    setGenerandoMens(true);
    setAviso(null);
    try {
      const j = await api(`/api/clientes/${cliente.id}/mensualidades`, { method: "POST", body: "{}" });
      await recargar();
      setAviso({ ok: true, texto: c.mensualidadesCreadas(Number(j.creadas) || 0) });
    } catch (e) {
      fallo(e);
    } finally {
      setGenerandoMens(false);
    }
  };

  const eliminar = async () => {
    if (!confirm(c.confirmarEliminar(cliente.nombre_negocio))) return;
    try {
      await api(`/api/clientes/${cliente.id}`, { method: "DELETE" });
      onEliminado(cliente.id);
    } catch (e) {
      fallo(e);
    }
  };

  const pagos = [...(cliente.pagos ?? [])].sort((a, b) => (a.fecha_vencimiento ?? "9999").localeCompare(b.fecha_vencimiento ?? "9999") || a.created_at.localeCompare(b.created_at));
  const resumen = resumenPagos(pagos);
  const mensualidadesPend = pagos.filter((p) => p.tipo === "mensualidad" && p.estado === "pendiente");
  const mensualidadesPorMoneda = [...mensualidadesPend.reduce((m, p) => m.set(p.moneda ?? moneda, (m.get(p.moneda ?? moneda) ?? 0) + Number(p.monto)), new Map<string, number>())];
  const cambiosSuscripcion = (["plan_hablahora", "cuota_mensual", "inicio_cuota"] as const).some((k) => (form[k] ?? null) !== (cliente[k] ?? null));
  const sinCatalogo = !!form.plan_hablahora && !hablahoraDisponibleEn(moneda);
  const diferencia = form.monto_total != null ? Number(form.monto_total) - resumen.total : 0;
  const retrasos = pagos
    .filter((p) => p.estado === "pagado" && p.fecha_pago && p.fecha_vencimiento && p.fecha_pago > p.fecha_vencimiento)
    .map((p) => Math.round((Date.parse(p.fecha_pago!) - Date.parse(p.fecha_vencimiento!)) / 86_400_000));

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm" onClick={onCerrar}>
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={cliente.nombre_negocio}
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-3xl flex-col border-l border-emerald-500/40 bg-fondo shadow-2xl shadow-cyan-950/60"
      >
        <header className="flex items-start gap-3 border-b border-borde p-5">
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-xl font-semibold text-white">{cliente.nombre_negocio}</h2>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <EtiquetaEstadoCliente estado={cliente.estado} />
              {proyectoNombre && <span className="truncate">{proyectoNombre}</span>}
            </div>
          </div>
          <button type="button" onClick={onCerrar} className="grid size-9 place-items-center rounded-xl text-slate-400 hover:bg-white/5 hover:text-white" aria-label={t.comun.cerrar}>
            <X className="size-5" />
          </button>
        </header>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {aviso && (
            <p className={cx("rounded-xl border px-3 py-2 text-sm break-words", aviso.ok ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200" : "border-rose-500/40 bg-rose-500/10 text-rose-200")}>
              {aviso.texto}
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            {cliente.lead_id && (
              <Link href={`/crm?lead=${cliente.lead_id}`} className={BOTON_NEON}>
                <ExternalLink className="size-4" /> {c.verLead}
              </Link>
            )}
            {cliente.diagnostico_id && (
              <Link href={`/diagnostico/${cliente.proyecto_id}/admin?diag=${cliente.diagnostico_id}`} target="_blank" className={BOTON_NEON}>
                <FileText className="size-4" /> {c.verDiagnostico}
              </Link>
            )}
          </div>

          {/* Propuesta personalizada (heredada del lead) */}
          <Bloque titulo={t.crm.propuestaIa} icono={<Sparkles className="size-4" />}>
            {lead?.propuesta_ia ? (
              <div className="flex flex-wrap items-center gap-3">
                <button type="button" onClick={() => setVerPropuesta(true)} className={BOTON_PRIMARIO}>
                  <FileText className="size-4" /> {t.crm.verPropuesta}
                </button>
                {lead.propuesta_ia_fecha && (
                  <span className="text-xs text-slate-500">
                    {t.crm.generadaEl(new Date(lead.propuesta_ia_fecha).toLocaleString(t.locale, { dateStyle: "medium", timeStyle: "short" }))}
                  </span>
                )}
              </div>
            ) : (
              <p className="text-sm text-slate-400">
                {t.crm.sinPropuestaCliente}{" "}
                {cliente.lead_id && (
                  <Link href={`/crm?lead=${cliente.lead_id}`} className="text-cyan-300 hover:underline">
                    {c.verLead} →
                  </Link>
                )}
              </p>
            )}
          </Bloque>

          {/* Fotos del negocio para la landing */}
          <Bloque titulo={c.fotos.titulo} icono={<Images className="size-4" />}>
            <FotosCliente clienteId={cliente.id} api={api} onError={fallo} />
          </Bloque>

          {/* Entregables (Agente 5.3) */}
          <Bloque titulo={c.entregables} icono={<Hammer className="size-4" />}>
            <EntregablesCliente cliente={cliente} api={api} onCambio={recargar} onError={fallo} />
          </Bloque>

          {/* Onboarding */}
          <Bloque titulo={c.onboarding} icono={<ClipboardCheck className="size-4" />} accion={<span className="text-xs text-slate-400">{c.progreso(hechas, tareas.length)}</span>}>
            <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-black/40">
              <div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-cyan-500 transition-all" style={{ width: `${tareas.length ? (hechas / tareas.length) * 100 : 0}%` }} />
            </div>
            <ul className="space-y-1">
              {tareas.map((x) => (
                <li key={x.id} className="group flex items-center gap-2.5 rounded-lg px-1.5 py-1 hover:bg-white/[0.03]">
                  <input
                    type="checkbox"
                    checked={x.hecho}
                    onChange={(e) => guardarOnboarding(tareas.map((y) => (y.id === x.id ? { ...y, hecho: e.target.checked, fecha: e.target.checked ? hoyISO() : null } : y)))}
                    className="size-4 accent-cyan-500"
                    aria-label={textoTarea(x)}
                  />
                  <span className={cx("flex-1 text-sm", x.hecho ? "text-slate-500 line-through" : "text-slate-200")}>{textoTarea(x)}</span>
                  {x.hecho && x.fecha && <span className="text-[11px] text-slate-500">{x.fecha}</span>}
                  <button
                    type="button"
                    onClick={() => guardarOnboarding(tareas.filter((y) => y.id !== x.id))}
                    className="rounded p-1 text-slate-600 opacity-0 group-hover:opacity-100 hover:text-rose-300 focus:opacity-100"
                    aria-label={c.quitarTarea}
                  >
                    <X className="size-3.5" />
                  </button>
                </li>
              ))}
            </ul>
            {faltantesHablahora.length > 0 && (
              <button
                type="button"
                onClick={() => guardarOnboarding([...tareas, ...faltantesHablahora.map((id) => ({ id, hecho: false }))])}
                className={cx(BOTON_NEON, "mt-2")}
              >
                <Plus className="size-4" /> {c.anadirTareasHablahora}
              </button>
            )}
            <form
              className="mt-2 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (!nuevaTarea.trim()) return;
                guardarOnboarding([...tareas, { id: `extra-${Date.now()}`, hecho: false, texto: nuevaTarea.trim() }]);
                setNuevaTarea("");
              }}
            >
              <input value={nuevaTarea} onChange={(e) => setNuevaTarea(e.target.value)} placeholder={c.nuevaTarea} className={INPUT_NEON} />
              <button type="submit" className={BOTON_NEON}>
                <Plus className="size-4" /> {c.anadir}
              </button>
            </form>
          </Bloque>

          {/* Pagos */}
          <Bloque
            titulo={c.pagos}
            icono={<CircleDollarSign className="size-4" />}
            accion={
              <a href={`/api/pagos/csv?cliente=${cliente.id}`} className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-cyan-300">
                <Download className="size-3.5" /> CSV
              </a>
            }
          >
            <div className="mb-3 grid grid-cols-3 gap-2 text-center">
              {[
                { k: c.totalPagos, v: resumen.total, cl: "text-white" },
                { k: c.cobrado, v: resumen.pagado, cl: "text-emerald-300" },
                { k: c.pendiente, v: resumen.pendiente, cl: "text-amber-300" },
              ].map((x) => (
                <div key={x.k} className="rounded-xl border border-borde bg-panel/60 p-2">
                  <p className="text-[11px] text-slate-400">{x.k}</p>
                  <p className={cx("font-semibold tabular-nums", x.cl)}>{$(x.v)}</p>
                </div>
              ))}
            </div>
            {mensualidadesPorMoneda.length > 0 && (
              <p className="mb-3 rounded-lg border border-cyan-500/30 bg-cyan-500/5 px-3 py-2 text-xs text-cyan-200">
                {c.mensualidadesPendientes(mensualidadesPend.length, mensualidadesPorMoneda.map(([m, v]) => importe(v, m)).join(" · "))}
              </p>
            )}
            {retrasos.length > 0 && (
              <p className="mb-3 rounded-lg border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-xs text-amber-200">
                {c.resumenRetrasos(retrasos.length, Math.round(retrasos.reduce((a, b) => a + b, 0) / retrasos.length))}
              </p>
            )}
            {Math.abs(diferencia) >= 0.01 && <p className="mb-3 rounded-lg border border-amber-500/40 bg-amber-500/5 px-3 py-2 text-xs text-amber-200">{c.noCuadra($(diferencia))}</p>}
            <div className="space-y-2">
              {pagos.length ? (
                // La key incluye updated_at: tras guardar, la fila se vuelve a montar con los datos del servidor.
                pagos.map((p) => <FilaPago key={`${p.id}-${p.updated_at}`} pago={p} moneda={moneda} onGuardar={guardarPago} onEliminar={eliminarPago} />)
              ) : (
                <p className="text-sm text-slate-500 italic">{c.sinPagos}</p>
              )}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {!pagos.length && Number(form.monto_total) > 0 && (
                <button type="button" onClick={generarPagos} disabled={generando} className={BOTON_PRIMARIO} title={c.generarPagosAyuda}>
                  {generando ? <Loader2 className="size-4 animate-spin" /> : <Wand2 className="size-4" />} {c.generarPagos}
                </button>
              )}
              <button type="button" onClick={anadirPago} className={BOTON_NEON}>
                <Plus className="size-4" /> {c.anadirPago}
              </button>
            </div>
          </Bloque>

          {/* Suscripción HablaHora */}
          <Bloque titulo={c.suscripcion} icono={<Repeat className="size-4" />}>
            <div className="grid gap-3 sm:grid-cols-3">
              <Campo etiqueta={c.plan}>
                <select
                  value={form.plan_hablahora ?? ""}
                  onChange={(e) => {
                    const p = esPlanId(e.target.value) ? e.target.value : null;
                    setForm((f) => ({ ...f, plan_hablahora: p, cuota_mensual: p && f.cuota_mensual == null ? precioEn(p, moneda)?.cuota ?? null : f.cuota_mensual }));
                  }}
                  className={cx(INPUT_NEON, "bg-panel")}
                >
                  <option value="" className="bg-panel">{c.sinPlan}</option>
                  {PLAN_IDS.map((id) => (
                    <option key={id} value={id} className="bg-panel">{PLANES[id].nombre}</option>
                  ))}
                </select>
              </Campo>
              <Campo etiqueta={`${c.cuotaNeta} (${moneda})`}>
                <input type="number" min={0} step="any" value={form.cuota_mensual ?? ""} onChange={(e) => set("cuota_mensual", e.target.value === "" ? null : Number(e.target.value))} className={cx(INPUT_NEON, "tabular-nums")} />
              </Campo>
              <Campo etiqueta={c.inicioCuota}>
                <input type="date" value={form.inicio_cuota ?? ""} onChange={(e) => set("inicio_cuota", e.target.value || null)} className={cx(INPUT_NEON, "[color-scheme:dark]")} />
              </Campo>
            </div>
            <p className="mt-2 text-xs text-slate-500">{c.inicioCuotaAyuda}</p>
            {sinCatalogo && <p className="mt-2 text-xs text-amber-300">{t.clientes.convContrato.sinCatalogo(moneda)}</p>}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={generarMensualidades}
                disabled={generandoMens || cambiosSuscripcion || !form.cuota_mensual || !form.inicio_cuota}
                title={c.generarMensualidadesAyuda}
                className={BOTON_NEON}
              >
                {generandoMens ? <Loader2 className="size-4 animate-spin" /> : <Repeat className="size-4" />} {c.generarMensualidades}
              </button>
              {cambiosSuscripcion && <span className="text-xs text-amber-300">{c.guardaAntesMensualidades}</span>}
            </div>
          </Bloque>

          {/* Contrato */}
          <Bloque titulo={c.contrato}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Campo etiqueta={c.colEstado}>
                <select value={form.estado} onChange={(e) => set("estado", e.target.value as EstadoCliente)} className={cx(INPUT_NEON, "bg-panel")}>
                  {ESTADOS_CLIENTE.map((e) => (
                    <option key={e} value={e} className="bg-panel">
                      {c.estados[e]}
                    </option>
                  ))}
                </select>
              </Campo>
              <Campo etiqueta={c.fechaInicio}>
                <input type="date" value={form.fecha_inicio ?? ""} onChange={(e) => set("fecha_inicio", e.target.value || null)} className={cx(INPUT_NEON, "[color-scheme:dark]")} />
              </Campo>
              <Campo etiqueta={c.montoTotal}>
                <div className="flex gap-2">
                  <input type="number" min={0} step="any" value={form.monto_total ?? ""} onChange={(e) => set("monto_total", e.target.value === "" ? null : Number(e.target.value))} className={cx(INPUT_NEON, "tabular-nums")} />
                  <input aria-label={c.moneda} value={form.moneda ?? ""} maxLength={3} placeholder="USD" onChange={(e) => set("moneda", e.target.value.toUpperCase() || null)} className={cx(INPUT_NEON, "w-20 uppercase")} />
                </div>
              </Campo>
              <Campo etiqueta={c.condiciones}>
                <input value={form.condiciones_pago ?? ""} onChange={(e) => set("condiciones_pago", e.target.value || null)} className={INPUT_NEON} />
              </Campo>
              <Campo etiqueta={c.alcance} ancho>
                <textarea rows={3} value={form.alcance ?? ""} onChange={(e) => set("alcance", e.target.value || null)} className={INPUT_NEON} />
              </Campo>
            </div>
          </Bloque>

          {/* Datos */}
          <Bloque titulo={c.datos}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Campo etiqueta={c.nombreNegocio}>
                <input value={form.nombre_negocio} onChange={(e) => set("nombre_negocio", e.target.value)} className={INPUT_NEON} />
              </Campo>
              <Campo etiqueta={c.razonSocial}>
                <input value={form.razon_social ?? ""} onChange={(e) => set("razon_social", e.target.value || null)} className={INPUT_NEON} />
              </Campo>
              <Campo etiqueta={c.identificadorFiscal}>
                <input value={form.identificador_fiscal ?? ""} onChange={(e) => set("identificador_fiscal", e.target.value || null)} className={INPUT_NEON} />
              </Campo>
              <Campo etiqueta={c.contacto}>
                <input value={form.contacto_nombre ?? ""} onChange={(e) => set("contacto_nombre", e.target.value || null)} className={INPUT_NEON} />
              </Campo>
              <Campo etiqueta={c.email}>
                <input type="email" value={form.email ?? ""} onChange={(e) => set("email", e.target.value || null)} className={INPUT_NEON} />
              </Campo>
              <Campo etiqueta={c.telefono}>
                <input value={form.telefono ?? ""} onChange={(e) => set("telefono", e.target.value || null)} className={INPUT_NEON} />
              </Campo>
              <Campo etiqueta={c.direccion} ancho>
                <input value={form.direccion ?? ""} onChange={(e) => set("direccion", e.target.value || null)} className={INPUT_NEON} />
              </Campo>
            </div>
          </Bloque>

          <Bloque titulo={c.notas}>
            <textarea rows={4} value={form.notas ?? ""} onChange={(e) => set("notas", e.target.value || null)} className={INPUT_NEON} />
          </Bloque>
        </div>

        <footer className="flex items-center gap-2 border-t border-borde p-4">
          <button type="button" onClick={eliminar} className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm text-rose-300/80 hover:bg-rose-500/10">
            <Trash2 className="size-4" /> {c.eliminar}
          </button>
          <button type="button" onClick={guardar} disabled={guardando || !sinGuardar} className={cx(BOTON_PRIMARIO, "ml-auto")}>
            {guardando ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} {c.guardar}
          </button>
        </footer>
      </aside>
      {verPropuesta && lead?.propuesta_ia && (
        <PropuestaIA
          propuesta={lead.propuesta_ia}
          negocio={cliente.nombre_negocio}
          fecha={lead.propuesta_ia_fecha}
          para={{ empresa: cliente.nombre_negocio, razon_social: cliente.razon_social, contacto: cliente.contacto_nombre, email: cliente.email, telefono: cliente.telefono }}
          numero={`P-${lead.id.slice(0, 8).toUpperCase()}`}
          leadId={lead.id}
          onCerrar={() => setVerPropuesta(false)}
        />
      )}
    </div>
  );
}
