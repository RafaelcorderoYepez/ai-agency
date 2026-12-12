"use client";

import { AtSign, Briefcase, ClipboardList, ExternalLink, EyeOff, Sparkles, FileText, Globe, Loader2, Mail, MapPin, MessageCircle, Phone, Save, Star, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { enlaceWhatsApp, sumarDiasISO } from "@/lib/crm/contacto";
import { tipoSugerido, esTipoMensaje } from "@/lib/crm/mensaje";
import { ETAPAS, TIPOS_MANUALES, TIPOS_MENSAJE, type Actividad, type Etapa, type Lead, type TipoActividad, type TipoMensaje } from "@/lib/crm/tipos";
import { useT } from "@/lib/i18n/idioma";
import { BOTON_NEON, BOTON_PRIMARIO, INPUT_NEON } from "../diagnostico/estilosConsultor";
import { BotonCopiar, cx } from "../ui";
import { EtiquetaEtapa, Score, TipoTelefono } from "./comunes";
import ModalCliente from "./ModalCliente";
import PropuestaIA from "./PropuestaIA";

/** Etapas desde las que se puede generar la propuesta personalizada (el lead ya respondió). */
const ETAPAS_PROPUESTA: Etapa[] = ["respondio", "reunion", "propuesta_enviada", "ganado"];

type Formulario = Pick<
  Lead,
  "etapa" | "motivo_perdida" | "nombre_negocio" | "contacto_nombre" | "telefono" | "email" | "sitio_web" | "direccion" | "proxima_accion" | "proxima_accion_fecha" | "valor_estimado" | "moneda"
>;

const aFormulario = (l: Lead): Formulario => ({
  etapa: l.etapa,
  motivo_perdida: l.motivo_perdida,
  nombre_negocio: l.nombre_negocio,
  contacto_nombre: l.contacto_nombre,
  telefono: l.telefono,
  email: l.email,
  sitio_web: l.sitio_web,
  direccion: l.direccion,
  proxima_accion: l.proxima_accion,
  proxima_accion_fecha: l.proxima_accion_fecha,
  valor_estimado: l.valor_estimado,
  moneda: l.moneda,
});

function Bloque({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-borde bg-black/20 p-4">
      <h3 className="mb-3 text-xs font-semibold tracking-wide text-emerald-300 uppercase">{titulo}</h3>
      {children}
    </section>
  );
}

function Campo({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs text-slate-400">{etiqueta}</span>
      {children}
    </label>
  );
}

export default function FichaLead({ lead, proyectoNombre, onCerrar, onActualizado, onEliminado, onSesionCaducada }: {
  lead: Lead;
  proyectoNombre?: string;
  onCerrar: () => void;
  onActualizado: (l: Lead) => void;
  onEliminado: (id: string) => void;
  onSesionCaducada: () => void;
}) {
  const t = useT();
  const c = t.crm;
  const [form, setForm] = useState<Formulario>(() => aFormulario(lead));
  const [mensaje, setMensaje] = useState(lead.mensaje_ia?.mensaje ?? lead.gancho ?? "");
  // null = se usa el tipo sugerido según los WhatsApp ya registrados; si el usuario elige, se respeta.
  const [tipoElegido, setTipoElegido] = useState<TipoMensaje | null>(null);
  const [generandoMsg, setGenerandoMsg] = useState(false);
  const [actividades, setActividades] = useState<Actividad[] | null>(null);
  const [nueva, setNueva] = useState<{ tipo: TipoActividad; texto: string }>({ tipo: "nota", texto: "" });
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);
  const [clienteId, setClienteId] = useState<string | null | undefined>(undefined);
  const [generando, setGenerando] = useState(false);
  const [verPropuesta, setVerPropuesta] = useState(false);
  const [verContrato, setVerContrato] = useState(false);
  const router = useRouter();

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

  const cargarHistorial = useCallback(async () => {
    try {
      setActividades(await api(`/api/crm/leads/${lead.id}/actividades`));
    } catch (e) {
      if ((e as Error).message !== "401") setAviso({ ok: false, texto: (e as Error).message });
    }
  }, [api, lead.id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    cargarHistorial();
  }, [cargarHistorial]);

  // Si el lead cambia desde fuera (p. ej. arrastrado en el tablero), se refleja la etapa en el formulario.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setForm((f) => ({ ...f, etapa: lead.etapa, motivo_perdida: lead.motivo_perdida }));
  }, [lead.etapa, lead.motivo_perdida]);

  // Lead ganado: ¿ya es cliente? (para mostrar "Convertir en cliente" o "Ver ficha de cliente").
  useEffect(() => {
    if (lead.etapa !== "ganado") return;
    api(`/api/clientes?lead=${lead.id}`)
      .then((cs: { id: string }[]) => setClienteId(cs[0]?.id ?? null))
      .catch(() => setClienteId(null));
  }, [api, lead.id, lead.etapa]);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onCerrar();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onCerrar]);

  const set = <K extends keyof Formulario>(k: K, v: Formulario[K]) => setForm((f) => ({ ...f, [k]: v }));
  const sinGuardar = JSON.stringify(form) !== JSON.stringify(aFormulario(lead));

  const guardar = async () => {
    setGuardando(true);
    setAviso(null);
    try {
      const actualizado = await api(`/api/crm/leads/${lead.id}`, { method: "PATCH", body: JSON.stringify(form) });
      onActualizado(actualizado);
      setForm(aFormulario(actualizado));
      setAviso({ ok: true, texto: c.guardado });
      cargarHistorial();
    } catch (e) {
      if ((e as Error).message !== "401") setAviso({ ok: false, texto: (e as Error).message });
    } finally {
      setGuardando(false);
    }
  };

  const registrar = async (tipo: TipoActividad, descripcion?: string, extra?: Record<string, unknown>) => {
    try {
      const r = await api(`/api/crm/leads/${lead.id}/actividades`, { method: "POST", body: JSON.stringify({ tipo, descripcion, ...extra }) });
      onActualizado(r.lead);
      await cargarHistorial();
      return r.lead as Lead;
    } catch (e) {
      if ((e as Error).message !== "401") setAviso({ ok: false, texto: (e as Error).message });
      return null;
    }
  };

  const wa = enlaceWhatsApp(form.telefono, mensaje);
  const abrirWhatsApp = async () => {
    if (!wa) return;
    window.open(wa, "_blank", "noopener");
    // La cadencia de seguimiento (3/4/7 días) la aplica ahora el servidor al registrar la actividad.
    const actualizado = await registrar("whatsapp", undefined, { mensaje });
    if (!actualizado) return;
    // Refleja la próxima acción del servidor en el formulario solo si el usuario no la había editado.
    const previo = aFormulario(lead);
    setForm((f) =>
      f.proxima_accion === previo.proxima_accion && f.proxima_accion_fecha === previo.proxima_accion_fecha
        ? { ...f, proxima_accion: actualizado.proxima_accion, proxima_accion_fecha: actualizado.proxima_accion_fecha }
        : f,
    );
  };

  // URL pública del survey con ?lead= para vincular la respuesta a este lead.
  const origenPublico = process.env.NEXT_PUBLIC_URL_PUBLICA?.replace(/\/$/, "") || (typeof window !== "undefined" ? window.location.origin : "");
  const enlaceLocal = /\/\/(localhost|127\.0\.0\.1)/.test(origenPublico);
  const prepararEnlace = () =>
    setMensaje(c.mensajeEnlace(form.contacto_nombre, form.nombre_negocio, `${origenPublico}/diagnostico/${lead.proyecto_id}?lead=${lead.id}`));

  const eliminar = async () => {
    if (!confirm(c.confirmarEliminar(lead.nombre_negocio))) return;
    try {
      await api(`/api/crm/leads/${lead.id}`, { method: "DELETE" });
      onEliminado(lead.id);
    } catch (e) {
      if ((e as Error).message !== "401") setAviso({ ok: false, texto: (e as Error).message });
    }
  };

  // Propuesta personalizada (Agente 4.2): ~1 min; se avisa si hay poco con qué personalizar.
  const notasUtiles = (actividades ?? []).filter((a) => ["nota", "llamada", "reunion", "email"].includes(a.tipo) && a.descripcion).length;
  const pocosDatos = !lead.diagnostico_id && notasUtiles === 0;
  const generarPropuesta = async () => {
    if (lead.propuesta_ia && !confirm(c.confirmarRegenerar)) return;
    setGenerando(true);
    setAviso(null);
    try {
      const r = await api(`/api/crm/leads/${lead.id}/propuesta`, { method: "POST", body: JSON.stringify({ forzar: !!lead.propuesta_ia }) });
      onActualizado({ ...lead, propuesta_ia: r.propuesta_ia, propuesta_ia_fecha: new Date().toISOString() });
      setVerPropuesta(true);
    } catch (e) {
      if ((e as Error).message !== "401") setAviso({ ok: false, texto: (e as Error).message });
    } finally {
      setGenerando(false);
    }
  };

  // Contactos del sitio web: lee páginas públicas del sitio del lead; rellena el correo solo si estaba vacío.
  const [buscandoWeb, setBuscandoWeb] = useState(false);
  const buscarEnSitio = async () => {
    setBuscandoWeb(true);
    setAviso(null);
    try {
      const r = await api(`/api/crm/leads/${lead.id}/enriquecer`, { method: "POST", body: "{}" });
      onActualizado(r.lead);
      if (r.correo_nuevo) set("email", r.lead.email);
    } catch (e) {
      if ((e as Error).message !== "401") setAviso({ ok: false, texto: (e as Error).message });
    } finally {
      setBuscandoWeb(false);
    }
  };
  const web = lead.datos_prospeccion?.contactos_web;

  // Borrador de mensaje con IA: nunca se envía solo; el consultor lo revisa en el textarea.
  const contactosWa = (actividades ?? []).filter((a) => a.tipo === "whatsapp").length;
  const tipoMensaje = tipoElegido ?? tipoSugerido(contactosWa);
  const borrador = lead.mensaje_ia;
  const generarBorrador = async () => {
    // Si el texto fue editado a mano (no es el borrador ni el gancho), se pide confirmación antes de pisarlo.
    const editado = mensaje.trim() !== "" && mensaje !== (borrador?.mensaje ?? "") && mensaje !== (lead.gancho ?? "");
    if (editado && !confirm(c.confirmarSobrescribirBorrador)) return;
    setGenerandoMsg(true);
    setAviso(null);
    try {
      const r = await api(`/api/crm/leads/${lead.id}/mensaje`, { method: "POST", body: JSON.stringify({ tipo: tipoMensaje }) });
      setMensaje(r.borrador.mensaje);
      onActualizado(r.lead);
    } catch (e) {
      if ((e as Error).message !== "401") setAviso({ ok: false, texto: (e as Error).message });
    } finally {
      setGenerandoMsg(false);
    }
  };

  const describir = (a: Actividad) => {
    if (a.tipo === "cambio_etapa" && a.datos.desde && a.datos.hasta) return `${c.etapas[a.datos.desde]} → ${c.etapas[a.datos.hasta]}`;
    if (a.tipo === "diagnostico" && typeof a.datos.canal === "string" && a.datos.canal in c.canalesEntrada) return `${c.actividades.diagnostico} · ${c.canalesEntrada[a.datos.canal as keyof typeof c.canalesEntrada]}`;
    return c.actividades[a.tipo];
  };

  const p = lead.datos_prospeccion;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm" onClick={onCerrar}>
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={lead.nombre_negocio}
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-2xl flex-col border-l border-emerald-500/40 bg-fondo shadow-2xl shadow-cyan-950/60"
      >
        {/* Cabecera */}
        <header className="flex items-start gap-3 border-b border-borde p-5">
          <Score valor={lead.score} grande />
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-xl font-semibold text-white">{lead.nombre_negocio}</h2>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <EtiquetaEtapa etapa={lead.etapa} />
              <span>{c.origenes[lead.origen]}</span>
              {proyectoNombre && <span className="truncate">· {proyectoNombre}</span>}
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

          {lead.etapa === "ganado" && clienteId !== undefined && (
            clienteId ? (
              <Link href={`/clientes?cliente=${clienteId}`} className={cx(BOTON_NEON, "w-full justify-center border-emerald-500/40 text-emerald-200")}>
                <Briefcase className="size-4" /> {t.clientes.verCliente}
              </Link>
            ) : (
              <button type="button" onClick={() => setVerContrato(true)} className={cx(BOTON_PRIMARIO, "w-full justify-center")}>
                <Briefcase className="size-4" /> {t.clientes.convertir}
              </button>
            )
          )}

          {/* Contactar */}
          <Bloque titulo={c.colContacto}>
            {form.telefono ? (
              <>
                <div className="mb-3 rounded-xl border border-borde bg-panel p-3">
                  <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-cyan-300">
                    <Sparkles className="size-3.5" aria-hidden="true" /> {c.borradorIa}
                  </p>
                  <div className="flex flex-wrap items-end gap-2">
                    <label className="block">
                      <span className="mb-1 block text-xs text-slate-400">{c.tipoMensaje}</span>
                      <select
                        value={tipoMensaje}
                        onChange={(e) => esTipoMensaje(e.target.value) && setTipoElegido(e.target.value)}
                        disabled={generandoMsg}
                        className={cx(INPUT_NEON, "w-auto bg-panel")}
                      >
                        {TIPOS_MENSAJE.map((tp) => (
                          <option key={tp} value={tp} className="bg-panel">
                            {c.tiposMensaje[tp]}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button type="button" onClick={generarBorrador} disabled={generandoMsg} className={borrador ? BOTON_NEON : BOTON_PRIMARIO}>
                      {generandoMsg ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Sparkles className="size-4" aria-hidden="true" />}
                      {borrador ? c.regenerarBorrador : c.generarBorrador}
                    </button>
                  </div>
                  <p role="status" aria-live="polite" className="mt-2 min-h-4 text-xs text-cyan-300">
                    {generandoMsg ? c.generandoBorrador : ""}
                  </p>
                  <p className="text-[11px] text-slate-500">{c.borradorAyuda}</p>
                  {borrador?.alternativa && (
                    <div className="mt-3 rounded-lg border border-borde bg-black/20 p-2.5">
                      <p className="mb-1 text-xs text-emerald-300">{c.alternativaIa}</p>
                      <p className="text-sm whitespace-pre-line text-slate-300">{borrador.alternativa}</p>
                      <button type="button" onClick={() => setMensaje(borrador.alternativa ?? "")} className={cx(BOTON_NEON, "mt-2 px-2.5 py-1 text-xs")}>
                        {c.usarAlternativa}
                      </button>
                    </div>
                  )}
                  {borrador?.nota && (
                    <p className="mt-3 flex items-start gap-1.5 text-xs text-slate-400">
                      <EyeOff className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        <span className="font-medium">{c.notaInternaIa}</span> {borrador.nota}
                      </span>
                    </p>
                  )}
                  {borrador && lead.mensaje_ia_fecha && (
                    <p className="mt-2 text-xs text-slate-500">{c.generadaEl(new Date(lead.mensaje_ia_fecha).toLocaleString(t.locale, { dateStyle: "medium", timeStyle: "short" }))}</p>
                  )}
                </div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label htmlFor="mensaje-wa" className="block text-xs text-slate-400">{c.mensaje}</label>
                  <BotonCopiar texto={mensaje} etiqueta={c.copiarMensaje} />
                </div>
                <textarea id="mensaje-wa" value={mensaje} onChange={(e) => setMensaje(e.target.value)} rows={6} className={INPUT_NEON} />
                <p className="mt-1 text-[11px] text-slate-500">{c.mensajeAyuda}</p>
              </>
            ) : null}
            {form.telefono && enlaceLocal && mensaje.includes("/diagnostico/") && (
              <p className="mt-2 rounded-lg border border-amber-500/40 bg-amber-500/5 px-2.5 py-1.5 text-[11px] text-amber-200">{c.enlaceLocal(origenPublico)}</p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={abrirWhatsApp}
                disabled={!wa}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-emerald-500 disabled:opacity-40"
              >
                <MessageCircle className="size-4" /> {c.abrirWhatsapp}
              </button>
              {form.telefono && (
                <button type="button" onClick={prepararEnlace} className={BOTON_NEON}>
                  <ClipboardList className="size-4" /> {c.enviarEnlace}
                </button>
              )}
              {form.telefono && (
                <a href={`tel:${form.telefono.replace(/\s/g, "")}`} className={BOTON_NEON}>
                  <Phone className="size-4" /> {c.llamar}
                </a>
              )}
              {form.email && (
                <a href={`mailto:${form.email}`} className={BOTON_NEON}>
                  <Mail className="size-4" /> {c.escribirEmail}
                </a>
              )}
              <span className="ml-auto self-center">
                <TipoTelefono lead={{ telefono: form.telefono, whatsapp_probable: lead.whatsapp_probable }} />
              </span>
            </div>
          </Bloque>

          {/* Propuesta personalizada (Agente 4.2) */}
          {(ETAPAS_PROPUESTA.includes(lead.etapa) || lead.propuesta_ia) && (
            <Bloque titulo={c.propuestaIa}>
              <p className="mb-3 text-xs text-slate-400">{c.propuestaIaAyuda}</p>
              {pocosDatos && !lead.propuesta_ia && (
                <p className="mb-3 rounded-lg border border-amber-500/40 bg-amber-500/5 px-2.5 py-1.5 text-xs text-amber-200">{c.avisoPocosDatos}</p>
              )}
              {lead.propuesta_ia && lead.propuesta_ia_fecha && (
                <p className="mb-2 text-xs text-slate-500">{c.generadaEl(new Date(lead.propuesta_ia_fecha).toLocaleString(t.locale, { dateStyle: "medium", timeStyle: "short" }))}</p>
              )}
              <div className="flex flex-wrap gap-2">
                {lead.propuesta_ia && (
                  <button type="button" onClick={() => setVerPropuesta(true)} className={BOTON_PRIMARIO}>
                    <FileText className="size-4" /> {c.verPropuesta}
                  </button>
                )}
                <button type="button" onClick={generarPropuesta} disabled={generando} className={lead.propuesta_ia ? BOTON_NEON : BOTON_PRIMARIO}>
                  {generando ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
                  {generando ? c.generandoPropuesta : lead.propuesta_ia ? c.regenerarPropuesta : c.generarPropuesta}
                </button>
              </div>
            </Bloque>
          )}

          {/* Seguimiento */}
          <Bloque titulo={c.seguimiento}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Campo etiqueta={c.colEtapa}>
                <select value={form.etapa} onChange={(e) => set("etapa", e.target.value as Etapa)} className={cx(INPUT_NEON, "bg-panel")}>
                  {ETAPAS.map((e) => (
                    <option key={e} value={e} className="bg-panel">
                      {c.etapas[e]}
                    </option>
                  ))}
                </select>
              </Campo>
              <Campo etiqueta={c.valor}>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min={0}
                    value={form.valor_estimado ?? ""}
                    onChange={(e) => set("valor_estimado", e.target.value === "" ? null : Number(e.target.value))}
                    className={cx(INPUT_NEON, "tabular-nums")}
                  />
                  <input
                    aria-label={c.moneda}
                    value={form.moneda ?? ""}
                    maxLength={3}
                    placeholder="USD"
                    onChange={(e) => set("moneda", e.target.value.toUpperCase() || null)}
                    className={cx(INPUT_NEON, "w-20 uppercase")}
                  />
                </div>
              </Campo>
              {form.etapa === "perdido" && (
                <div className="sm:col-span-2">
                  <Campo etiqueta={c.motivoPerdida}>
                    <input value={form.motivo_perdida ?? ""} onChange={(e) => set("motivo_perdida", e.target.value || null)} className={INPUT_NEON} />
                  </Campo>
                </div>
              )}
              <div className="sm:col-span-2">
                <Campo etiqueta={c.proximaAccion}>
                  <input value={form.proxima_accion ?? ""} placeholder={c.proximaAccionEj} onChange={(e) => set("proxima_accion", e.target.value || null)} className={INPUT_NEON} />
                </Campo>
              </div>
              <div className="flex flex-wrap items-end gap-2 sm:col-span-2">
                <Campo etiqueta={c.fecha}>
                  <input
                    type="date"
                    value={form.proxima_accion_fecha ?? ""}
                    onChange={(e) => set("proxima_accion_fecha", e.target.value || null)}
                    className={cx(INPUT_NEON, "w-44 [color-scheme:dark]")}
                  />
                </Campo>
                {[1, 3, 7].map((d) => (
                  <button key={d} type="button" onClick={() => set("proxima_accion_fecha", sumarDiasISO(d))} className={cx(BOTON_NEON, "px-2.5 py-2 text-xs")}>
                    {c.masDias(d)}
                  </button>
                ))}
              </div>
            </div>
          </Bloque>

          {/* Datos */}
          <Bloque titulo={c.datos}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Campo etiqueta={c.nombreNegocio}>
                <input value={form.nombre_negocio} onChange={(e) => set("nombre_negocio", e.target.value)} className={INPUT_NEON} />
              </Campo>
              <Campo etiqueta={c.contactoNombre}>
                <input value={form.contacto_nombre ?? ""} onChange={(e) => set("contacto_nombre", e.target.value || null)} className={INPUT_NEON} />
              </Campo>
              <Campo etiqueta={c.telefono}>
                <input value={form.telefono ?? ""} onChange={(e) => set("telefono", e.target.value || null)} className={INPUT_NEON} />
              </Campo>
              <Campo etiqueta={c.email}>
                <input type="email" value={form.email ?? ""} onChange={(e) => set("email", e.target.value || null)} className={INPUT_NEON} />
              </Campo>
              <Campo etiqueta={c.web}>
                <input value={form.sitio_web ?? ""} onChange={(e) => set("sitio_web", e.target.value || null)} className={INPUT_NEON} />
              </Campo>
              <Campo etiqueta={c.direccion}>
                <input value={form.direccion ?? ""} onChange={(e) => set("direccion", e.target.value || null)} className={INPUT_NEON} />
              </Campo>
            </div>
          </Bloque>

          {/* Prospección (Agente 3) */}
          {(lead.gancho || p.motivo_calificacion || p.rating_google != null || lead.sitio_web || p.nombre_maps) && (
            <Bloque titulo={c.prospeccion}>
              <div className="mb-3 flex flex-wrap items-center gap-4 text-sm">
                {p.rating_google != null && (
                  <span className="flex items-center gap-1 text-amber-300">
                    <Star className="size-4 fill-amber-300" /> {p.rating_google}
                    <span className="text-slate-500">({c.resenas(p.total_resenas ?? 0)})</span>
                  </span>
                )}
                {lead.direccion && (
                  <span className="flex items-center gap-1 text-slate-400">
                    <MapPin className="size-4" /> {lead.direccion}
                  </span>
                )}
                {lead.sitio_web && (
                  <a href={lead.sitio_web} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-blue-300 hover:underline">
                    <Globe className="size-4" /> {lead.sitio_web.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}
                    <ExternalLink className="size-3" />
                  </a>
                )}
              </div>
              {lead.sitio_web && (
                <div className="mb-3 rounded-lg border border-borde bg-black/20 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs text-emerald-300">{c.contactosWeb}</p>
                    <button type="button" onClick={buscarEnSitio} disabled={buscandoWeb} className={cx(BOTON_NEON, "h-8 px-3 text-xs")}>
                      {buscandoWeb ? <Loader2 className="size-3.5 animate-spin" /> : <AtSign className="size-3.5" />} {web ? c.buscarDeNuevo : c.buscarEnSitio}
                    </button>
                  </div>
                  {web?.estado === "error" && <p className="mt-2 text-xs text-amber-300">{c.contactosError}</p>}
                  {web?.estado === "sin_resultados" && <p className="mt-2 text-xs text-slate-400">{c.contactosSinDatos}</p>}
                  {web && web.estado === "ok" && (
                    <ul className="mt-2 space-y-1.5 text-sm">
                      {web.emails.map((e) => (
                        <li key={e} className="flex items-center gap-2">
                          <Mail className="size-3.5 shrink-0 text-slate-500" />
                          <span className="min-w-0 flex-1 truncate text-slate-200">{e}</span>
                          {form.email?.toLowerCase() === e ? (
                            <span className="text-xs text-emerald-300">{c.correoEnUso}</span>
                          ) : (
                            <button type="button" onClick={() => set("email", e)} title={c.usarCorreoAyuda} className="rounded border border-borde px-2 py-0.5 text-xs text-cyan-300 hover:bg-white/5">
                              {c.usarCorreo}
                            </button>
                          )}
                        </li>
                      ))}
                      {web.whatsapp.map((w) => (
                        <li key={w} className="flex items-center gap-2">
                          <MessageCircle className="size-3.5 shrink-0 text-slate-500" />
                          <a href={`https://wa.me/${w}`} target="_blank" rel="noopener noreferrer" className="text-cyan-300 hover:underline">+{w}</a>
                        </li>
                      ))}
                      {(["instagram", "facebook", "linkedin"] as const).map((k) =>
                        web.redes[k] ? (
                          <li key={k} className="flex items-center gap-2">
                            <Globe className="size-3.5 shrink-0 text-slate-500" />
                            <a href={web.redes[k]} target="_blank" rel="noopener noreferrer" className="truncate text-cyan-300 hover:underline">{web.redes[k]!.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}</a>
                          </li>
                        ) : null,
                      )}
                    </ul>
                  )}
                  {web && <p className="mt-2 text-[11px] text-slate-500">{c.contactosRevisado(new Date(web.fecha).toLocaleDateString(t.locale))}</p>}
                </div>
              )}
              {p.nombre_maps && (
                <>
                  <p className="text-xs text-emerald-300">{c.nombreMaps}</p>
                  <p className="mb-3 text-sm text-slate-400">{p.nombre_maps}</p>
                </>
              )}
              {p.motivo_calificacion && (
                <>
                  <p className="text-xs text-emerald-300">{c.motivo}</p>
                  <p className="mb-3 text-sm text-slate-300">{p.motivo_calificacion}</p>
                </>
              )}
              {lead.gancho && (
                <>
                  <p className="text-xs text-emerald-300">{c.gancho}</p>
                  <p className="text-sm text-slate-300">{lead.gancho}</p>
                </>
              )}
            </Bloque>
          )}

          {lead.diagnostico_id && (
            <Link href={`/diagnostico/${lead.proyecto_id}/admin?diag=${lead.diagnostico_id}`} target="_blank" className={cx(BOTON_NEON, "w-full justify-center")}>
              <FileText className="size-4" /> {c.verDiagnostico}
            </Link>
          )}

          {/* Historial */}
          <Bloque titulo={c.historial}>
            <form
              className="mb-4 flex flex-col gap-2"
              onSubmit={async (e) => {
                e.preventDefault();
                if (nueva.tipo === "nota" && !nueva.texto.trim()) return;
                if (await registrar(nueva.tipo, nueva.texto)) setNueva({ tipo: "nota", texto: "" });
              }}
            >
              <textarea value={nueva.texto} onChange={(e) => setNueva({ ...nueva, texto: e.target.value })} rows={2} placeholder={c.notaPlaceholder} className={INPUT_NEON} />
              <div className="flex gap-2">
                <select aria-label={c.tipo} value={nueva.tipo} onChange={(e) => setNueva({ ...nueva, tipo: e.target.value as TipoActividad })} className={cx(INPUT_NEON, "w-auto bg-panel")}>
                  {TIPOS_MANUALES.map((tipo) => (
                    <option key={tipo} value={tipo} className="bg-panel">
                      {c.actividades[tipo]}
                    </option>
                  ))}
                </select>
                <button type="submit" className={cx(BOTON_NEON, "ml-auto")}>
                  {c.registrar}
                </button>
              </div>
            </form>
            {!actividades ? (
              <Loader2 className="size-5 animate-spin text-emerald-300" />
            ) : !actividades.length ? (
              <p className="text-sm text-slate-500 italic">{c.sinHistorial}</p>
            ) : (
              <ol className="relative space-y-3 border-l border-emerald-500/30 pl-4">
                {actividades.map((a) => (
                  <li key={a.id}>
                    <span className="absolute -left-[5px] mt-1.5 size-2.5 rounded-full bg-cyan-500" />
                    <p className="text-xs text-slate-500">
                      {new Date(a.created_at).toLocaleString(t.locale, { dateStyle: "medium", timeStyle: "short" })} ·{" "}
                      <span className="font-medium text-slate-200">{describir(a)}</span>
                    </p>
                    {a.descripcion && <p className="mt-0.5 text-sm whitespace-pre-line text-slate-300">{a.descripcion}</p>}
                    {a.datos.mensaje && <p className="mt-1 rounded-lg bg-emerald-950/30 px-2.5 py-1.5 text-xs whitespace-pre-line text-emerald-100/80">{a.datos.mensaje}</p>}
                  </li>
                ))}
              </ol>
            )}
          </Bloque>
        </div>

        {/* Pie */}
        <footer className="flex items-center gap-2 border-t border-borde p-4">
          <button type="button" onClick={eliminar} className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm text-rose-300/80 hover:bg-rose-500/10">
            <Trash2 className="size-4" /> {c.eliminar}
          </button>
          <button type="button" onClick={guardar} disabled={guardando || !sinGuardar} className={cx(BOTON_PRIMARIO, "ml-auto")}>
            {guardando ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} {c.guardar}
          </button>
        </footer>
      </aside>
      {verContrato && (
        <ModalCliente
          leadId={lead.id}
          nombre={lead.nombre_negocio}
          onCerrar={() => setVerContrato(false)}
          onCreado={(id) => router.push(`/clientes?cliente=${id}`)}
          onSesionCaducada={onSesionCaducada}
        />
      )}
      {verPropuesta && lead.propuesta_ia && (
        <PropuestaIA
          propuesta={lead.propuesta_ia}
          negocio={lead.nombre_negocio}
          fecha={lead.propuesta_ia_fecha}
          para={{ empresa: lead.nombre_negocio, contacto: lead.contacto_nombre, email: lead.email, telefono: lead.telefono }}
          numero={`P-${lead.id.slice(0, 8).toUpperCase()}`}
          leadId={lead.id}
          onCerrar={() => setVerPropuesta(false)}
        />
      )}
    </div>
  );
}
