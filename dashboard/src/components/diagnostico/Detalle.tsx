"use client";

import { ArrowLeft, Check, Copy, Download, FileText, Loader2, Mail, Plus, Printer, RotateCcw, Save, Trash2, User, Wallet } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { correoPropuesta, generarDocumentos, TITULOS_DOCS, type EntradaDocumentos, type IdiomaDoc } from "@/lib/diagnostico/generar";
import { PLANES } from "@/lib/hablahora/planes";
import { CONCEPTOS_BASE, conceptoImplementacion, traductor } from "@/lib/diagnostico/localizar";
import { detalleInicial, importe, subtotal, total } from "@/lib/diagnostico/precios";
import {
  COLUMNAS_DOCUMENTOS,
  ESTADOS_DIAGNOSTICO,
  type ColumnaDocumento,
  type Diagnostico,
  type EstadoDiagnostico,
  type LineaPrecio,
  type PrecioDetalle,
  type RespuestaConfig,
} from "@/lib/diagnostico/tipos";
import { IDIOMAS, useIdioma, useT } from "@/lib/i18n/idioma";
import { cx } from "../ui";
import { documentoCompletoMd } from "@/lib/propuestas/comun";
import { EstiloImpresion, estiloMarca, FirmaYPie, Membrete, type Destinatario } from "../propuestas/Membrete";
import { useAgencia } from "../propuestas/useAgencia";
import Markdown from "./Markdown";
import { BOTON_NEON, BOTON_PRIMARIO, EtiquetaEstado, INPUT_NEON } from "./estilosConsultor";

const slug = (t: string) =>
  t.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w]+/g, "_").replace(/^_|_$/g, "").slice(0, 40) || "cliente";

function descargar(nombre: string, contenido: string) {
  const url = URL.createObjectURL(new Blob([contenido], { type: "text/markdown;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: nombre });
  a.click();
  URL.revokeObjectURL(url);
}

function Tarjeta({ titulo, icono, children, accion }: { titulo: string; icono?: ReactNode; children: ReactNode; accion?: ReactNode }) {
  return (
    <section className="rounded-2xl border border-borde bg-panel/80 p-5 backdrop-blur">
      <header className="mb-4 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold tracking-wide text-slate-200 uppercase">
          {icono}
          {titulo}
        </h3>
        {accion}
      </header>
      {children}
    </section>
  );
}

export default function Detalle({ diagnostico: d, proyecto, onVolver, onGuardado, onSesionCaducada }: {
  diagnostico: Diagnostico;
  proyecto: RespuestaConfig;
  onVolver: () => void;
  onGuardado: (d: Diagnostico) => void;
  onSesionCaducada: () => void;
}) {
  const t = useT();
  const td = t.detalle;
  const { idioma } = useIdioma();
  const { config } = proyecto;
  const moneda = d.moneda || config.branding.moneda;
  const r = d.respuestas_survey;
  const inicial = useMemo(() => r.precio_detalle ?? detalleInicial(config, r), [r, config]);
  // Las opciones se guardan en español: se muestran en el idioma de la interfaz.
  const tr = useMemo(() => traductor(config, idioma === "en" ? proyecto.config_en : config), [config, proyecto.config_en, idioma]);

  const [detalle, setDetalle] = useState<PrecioDetalle>(inicial);
  const [condiciones, setCondiciones] = useState(d.condiciones_pago ?? config.precios_base.condiciones_pago_default);
  const [notas, setNotas] = useState(d.notas_consultor ?? "");
  const [estado, setEstado] = useState<EstadoDiagnostico>(d.estado);
  const [pestana, setPestana] = useState<ColumnaDocumento>("propuesta_md");
  // Los documentos salen por defecto en el idioma en que respondió el cliente.
  const [idiomaDoc, setIdiomaDoc] = useState<IdiomaDoc>(r.idioma ?? "es");
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);
  const [copiado, setCopiado] = useState(false);

  const entrada: EntradaDocumentos = { proyecto, cliente: d.datos_cliente, respuestas: r, detalle, condiciones, notas, fecha: new Date() };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const docs = useMemo(() => generarDocumentos(entrada, idiomaDoc), [proyecto, d.datos_cliente, r, detalle, condiciones, notas, idiomaDoc]);
  const titulos = TITULOS_DOCS[idiomaDoc];
  const empresa = r.negocio?.nombre_negocio || d.datos_cliente.nombre;
  // Membrete y firma de la propuesta comercial (los demás documentos son internos y van sin ellos).
  const agencia = useAgencia();
  const para: Destinatario = {
    empresa,
    razon_social: r.negocio?.razon_social,
    contacto: d.datos_cliente.nombre,
    email: d.datos_cliente.email,
    telefono: d.datos_cliente.telefono,
  };
  const numeroDoc = `D-${d.id.slice(0, 8).toUpperCase()}`;
  const fechaDoc = useMemo(() => new Date(), []);
  /** Texto que se copia o descarga: la propuesta lleva además el membrete y la firma. */
  const textoDoc = (col: ColumnaDocumento) => (col === "propuesta_md" ? documentoCompletoMd(docs[col], agencia, para, fechaDoc, numeroDoc, idiomaDoc) : docs[col]);
  const $ = (n: number) => importe(n, moneda);
  const conceptoVisible = (l: LineaPrecio) => l.id === "asistente-impl" ? conceptoImplementacion(l.concepto, idioma) : (l.concepto === CONCEPTOS_BASE.es[l.id] ? CONCEPTOS_BASE[idioma][l.id] : tr(l.concepto));

  const sinGuardar =
    JSON.stringify(detalle) !== JSON.stringify(inicial) ||
    condiciones !== (d.condiciones_pago ?? config.precios_base.condiciones_pago_default) ||
    notas !== (d.notas_consultor ?? "") ||
    estado !== d.estado;

  const setLinea = (id: string, cambio: Partial<LineaPrecio>) =>
    setDetalle((x) => ({ ...x, lineas: x.lineas.map((l) => (l.id === id ? { ...l, ...cambio } : l)) }));

  const guardar = async (estadoForzado?: EstadoDiagnostico) => {
    setGuardando(true);
    setAviso(null);
    try {
      const res = await fetch(`/api/diagnostico/envios/${d.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ estado: estadoForzado ?? estado, precio_detalle: detalle, condiciones_pago: condiciones, notas_consultor: notas, ...docs }),
      });
      if (res.status === 401) return onSesionCaducada();
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? `Error ${res.status}`);
      if (estadoForzado) setEstado(estadoForzado);
      onGuardado(j);
      setAviso({ tipo: "ok", texto: td.guardado });
    } catch (e) {
      setAviso({ tipo: "error", texto: (e as Error).message });
    } finally {
      setGuardando(false);
    }
  };

  const enviarEmail = () => {
    const { asunto, cuerpo } = correoPropuesta(entrada, idiomaDoc);
    window.location.href = `mailto:${encodeURIComponent(d.datos_cliente.email)}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(cuerpo)}`;
    if (estado !== "propuesta_enviada" && confirm(td.marcarEnviada)) guardar("propuesta_enviada");
  };

  const imprimir = (columna: ColumnaDocumento) => {
    setPestana(columna);
    // Se espera a que React pinte la pestaña elegida antes de abrir el diálogo de impresión.
    requestAnimationFrame(() => requestAnimationFrame(() => window.print()));
  };

  const filasCliente: [string, string | undefined][] = [
    [td.nombre, d.datos_cliente.nombre],
    [td.email, d.datos_cliente.email],
    [td.telefono, d.datos_cliente.telefono],
    [td.razonSocial, r.negocio?.razon_social],
    [td.direccion, r.negocio?.direccion],
    [td.horario, r.negocio?.horario],
    [td.publico, r.negocio?.publico_objetivo?.map(tr).join(", ")],
    [td.servicios, [r.solicita_web && t.admin.web, r.solicita_automatizacion && t.admin.automatizacion].filter(Boolean).join(" + ")],
    [td.idiomaCliente, (r.idioma ?? "es").toUpperCase()],
    ...(r.solicita_web && r.presencia
      ? ([
          [td.dominio, r.presencia.tiene_dominio ? r.presencia.dominio || td.dominioSinIndicar : td.sinDominio],
          [td.tonoPaleta, [r.presencia.tono_marca && t.survey.tonos[r.presencia.tono_marca], r.presencia.paleta_colores].filter(Boolean).join(" · ")],
        ] as [string, string][])
      : []),
  ];

  return (
    <div>
      {/* Barra superior */}
      <div className="mb-6 flex flex-wrap items-center gap-3 print:hidden">
        <button type="button" onClick={onVolver} className={BOTON_NEON}>
          <ArrowLeft className="size-4" /> {t.comun.volver}
        </button>
        <div className="min-w-0">
          <h2 className="truncate text-2xl font-semibold text-white">{empresa}</h2>
          <p className="text-xs text-slate-500">
            {td.recibido(new Date(d.created_at).toLocaleString(t.locale))}
            {sinGuardar && <span className="font-medium text-amber-300"> · {td.sinGuardar}</span>}
          </p>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => guardar()} disabled={guardando} className={BOTON_PRIMARIO}>
            {guardando ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} {td.guardar}
          </button>
          <button type="button" onClick={() => imprimir("propuesta_md")} className={BOTON_NEON} title={t.comun.consejoPdf}>
            <Printer className="size-4" /> {td.descargarPdf}
          </button>
          <button type="button" onClick={enviarEmail} className={BOTON_NEON}>
            <Mail className="size-4" /> {td.enviarEmail}
          </button>
        </div>
      </div>
      {aviso && (
        <p
          role="status"
          className={cx(
            "mb-6 rounded-xl border px-4 py-2.5 text-sm break-words print:hidden",
            aviso.tipo === "ok" ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200" : "border-rose-500/40 bg-rose-500/10 text-rose-200",
          )}
        >
          {aviso.texto}
        </p>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(340px,420px)_1fr] print:block">
        {/* Columna izquierda */}
        <div className="space-y-5 print:hidden">
          <Tarjeta titulo={td.cliente} icono={<User className="size-4" />} accion={<EtiquetaEstado estado={estado} />}>
            <dl className="space-y-2 text-sm">
              {filasCliente
                .filter(([, v]) => v)
                .map(([k, v]) => (
                  <div key={k} className="grid grid-cols-[110px_1fr] gap-2">
                    <dt className="text-xs text-emerald-300">{k}</dt>
                    <dd className="break-words text-slate-200">{v}</dd>
                  </div>
                ))}
            </dl>
            <label className="mt-4 block text-xs text-emerald-300">
              {td.estado}
              <select value={estado} onChange={(e) => setEstado(e.target.value as EstadoDiagnostico)} className={cx(INPUT_NEON, "mt-1 bg-panel")}>
                {ESTADOS_DIAGNOSTICO.map((e) => (
                  <option key={e} value={e} className="bg-panel">
                    {t.estados[e]}
                  </option>
                ))}
              </select>
            </label>
          </Tarjeta>

          <Tarjeta
            titulo={td.motor(moneda)}
            icono={<Wallet className="size-4" />}
            accion={
              <button
                type="button"
                onClick={() => setDetalle(detalleInicial(config, r))}
                className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-cyan-300"
                title={td.restablecerAyuda}
              >
                <RotateCcw className="size-3.5" /> {td.restablecer}
              </button>
            }
          >
            <div className="space-y-2">
              {detalle.lineas.map((l) => (
                <div key={l.id} className="flex items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <input
                      aria-label={td.concepto}
                      value={conceptoVisible(l)}
                      onChange={(e) => setLinea(l.id, { concepto: e.target.value })}
                      className="w-full truncate rounded-lg border border-transparent bg-transparent px-1.5 py-1 text-sm text-slate-200 hover:border-borde focus:border-cyan-400 focus:outline-none"
                    />
                    <span className="px-1.5 text-[11px] text-slate-500">{td.categorias[l.categoria]}</span>
                  </div>
                  <input
                    aria-label={td.monto(l.concepto)}
                    type="number"
                    min={0}
                    step="any"
                    value={Number.isFinite(l.monto) ? l.monto : ""}
                    onChange={(e) => setLinea(l.id, { monto: e.target.value === "" ? 0 : Number(e.target.value) })}
                    className={cx(INPUT_NEON, "w-32 px-2 py-1.5 text-right tabular-nums")}
                  />
                  <button
                    type="button"
                    onClick={() => setDetalle((x) => ({ ...x, lineas: x.lineas.filter((y) => y.id !== l.id) }))}
                    className="grid size-8 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-rose-500/10 hover:text-rose-300"
                    aria-label={td.quitar(l.concepto)}
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  setDetalle((x) => ({ ...x, lineas: [...x.lineas, { id: `extra-${Date.now()}`, concepto: td.conceptoNuevo, categoria: "otro", monto: 0 }] }))
                }
                className="inline-flex items-center gap-1 rounded-lg px-1.5 py-1 text-sm text-cyan-300 hover:bg-cyan-500/10"
              >
                <Plus className="size-4" /> {td.anadirLinea}
              </button>
            </div>
            <div className="mt-4 space-y-1.5 border-t border-borde pt-4 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-400">{td.subtotal}</span>
                <span className="text-slate-200 tabular-nums">{$(subtotal(detalle))}</span>
              </div>
              <div className="flex items-center justify-between">
                <label htmlFor="desc" className="text-slate-400">{td.descuento}</label>
                <input
                  id="desc"
                  type="number"
                  min={0}
                  max={100}
                  value={detalle.descuento_pct}
                  onChange={(e) => setDetalle((x) => ({ ...x, descuento_pct: Math.min(100, Math.max(0, Number(e.target.value) || 0)) }))}
                  className={cx(INPUT_NEON, "w-20 px-2 py-1 text-right")}
                />
              </div>
              <div className="flex items-baseline justify-between pt-2">
                <span className="font-semibold text-white">{td.total}</span>
                <span className="bg-gradient-to-r from-emerald-200 to-cyan-300 bg-clip-text text-2xl font-bold text-transparent tabular-nums">{$(total(detalle))}</span>
              </div>
            </div>
          </Tarjeta>

          {detalle.cuota_mensual && (
            <Tarjeta
              titulo={td.cuotaMensual.titulo}
              icono={<Wallet className="size-4" />}
              accion={
                <button
                  type="button"
                  onClick={() => setDetalle((x) => ({ ...x, cuota_mensual: undefined }))}
                  className="grid size-8 place-items-center rounded-lg text-slate-500 hover:bg-rose-500/10 hover:text-rose-300"
                  aria-label={td.cuotaMensual.quitar}
                >
                  <Trash2 className="size-4" />
                </button>
              }
            >
              {(() => {
                const c = detalle.cuota_mensual;
                const setCuota = (cambio: Partial<typeof c>) => setDetalle((x) => ({ ...x, cuota_mensual: { ...c, ...cambio } }));
                const num = (v: string) => (v === "" ? 0 : Math.max(0, Number(v) || 0));
                return (
                  <div className="space-y-3 text-sm">
                    <p className="text-xs text-slate-500">{td.cuotaMensual.ayuda}</p>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">{td.cuotaMensual.plan}</span>
                      <span className="font-medium text-slate-200">{PLANES[c.plan].nombre}</span>
                    </div>
                    <label className="block">
                      <span className="text-slate-400">{td.cuotaMensual.concepto}</span>
                      <input value={c.concepto} onChange={(e) => setCuota({ concepto: e.target.value })} className={cx(INPUT_NEON, "mt-1 px-2 py-1.5")} />
                    </label>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <label className="block">
                        <span className="text-slate-400">{td.cuotaMensual.cuota}</span>
                        <input type="number" min={0} step="any" value={c.cuota} onChange={(e) => setCuota({ cuota: num(e.target.value) })} className={cx(INPUT_NEON, "mt-1 px-2 py-1.5 text-right tabular-nums")} />
                      </label>
                      <label className="block">
                        <span className="text-slate-400">{td.cuotaMensual.conversaciones}</span>
                        <input type="number" min={0} step={1} value={c.conversaciones_incluidas} onChange={(e) => setCuota({ conversaciones_incluidas: Math.round(num(e.target.value)) })} className={cx(INPUT_NEON, "mt-1 px-2 py-1.5 text-right tabular-nums")} />
                      </label>
                      <label className="block">
                        <span className="text-slate-400">{td.cuotaMensual.excedente}</span>
                        <input type="number" min={0} step="any" value={c.excedente_por_conversacion} onChange={(e) => setCuota({ excedente_por_conversacion: num(e.target.value) })} className={cx(INPUT_NEON, "mt-1 px-2 py-1.5 text-right tabular-nums")} />
                      </label>
                    </div>
                  </div>
                );
              })()}
            </Tarjeta>
          )}

          <Tarjeta titulo={td.condiciones}>
            <textarea value={condiciones} onChange={(e) => setCondiciones(e.target.value)} rows={2} className={INPUT_NEON} />
          </Tarjeta>

          <Tarjeta titulo={td.notas}>
            <textarea value={notas} onChange={(e) => setNotas(e.target.value)} rows={5} placeholder={td.notasAyuda} className={INPUT_NEON} />
          </Tarjeta>
        </div>

        {/* Columna derecha: documentos (hoja blanca, igual a como se imprime) */}
        <section className="min-w-0 rounded-2xl border border-borde bg-panel/80 print:border-0 print:bg-white">
          <div className="flex flex-wrap items-center gap-2 border-b border-borde p-3 print:hidden">
            <div role="tablist" className="flex flex-wrap gap-1 rounded-xl border border-borde bg-black/30 p-1">
              {COLUMNAS_DOCUMENTOS.map((c) => (
                <button
                  key={c}
                  type="button"
                  role="tab"
                  aria-selected={c === pestana}
                  onClick={() => setPestana(c)}
                  className={cx(
                    "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm transition",
                    c === pestana ? "bg-emerald-500 hover:bg-emerald-400 text-malla-tinta shadow-lg shadow-emerald-950/40" : "text-slate-400 hover:bg-white/5 hover:text-slate-200",
                  )}
                >
                  {c === "propuesta_md" && <FileText className="size-3.5" />}
                  {titulos[c].titulo}
                </button>
              ))}
            </div>
            <div className="ml-auto flex flex-wrap items-center gap-1.5">
              <div role="group" aria-label={td.idiomaDocs} title={td.idiomaDocs} className="flex rounded-lg border border-borde bg-black/30 p-0.5">
                {IDIOMAS.map((i) => (
                  <button
                    key={i}
                    type="button"
                    aria-pressed={idiomaDoc === i}
                    onClick={() => setIdiomaDoc(i)}
                    className={cx("rounded-md px-2 py-1 text-xs font-semibold uppercase", idiomaDoc === i ? "bg-emerald-600 text-white" : "text-slate-400 hover:text-white")}
                  >
                    {i}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(textoDoc(pestana));
                  setCopiado(true);
                  setTimeout(() => setCopiado(false), 1500);
                }}
                className={cx(BOTON_NEON, "px-2.5 py-1.5 text-xs")}
              >
                {copiado ? <Check className="size-3.5 text-emerald-400" /> : <Copy className="size-3.5" />} {copiado ? t.comun.copiado : td.copiarMd}
              </button>
              <button type="button" onClick={() => descargar(`${slug(empresa)}_${titulos[pestana].archivo}`, textoDoc(pestana))} className={cx(BOTON_NEON, "px-2.5 py-1.5 text-xs")}>
                <Download className="size-3.5" /> .MD
              </button>
              <button type="button" onClick={() => imprimir(pestana)} className={cx(BOTON_NEON, "px-2.5 py-1.5 text-xs")}>
                <Printer className="size-3.5" /> .PDF
              </button>
            </div>
          </div>
          <div className="p-4 sm:p-6 print:p-0">
            <article role="tabpanel" lang={idiomaDoc} className="mx-auto max-w-4xl rounded-xl bg-white px-6 py-8 shadow-2xl shadow-black/40 sm:px-12 print:max-w-none print:rounded-none print:p-0 print:shadow-none">
              {pestana === "propuesta_md" ? (
                <div style={estiloMarca(agencia)}>
                  <Membrete agencia={agencia} para={para} fecha={fechaDoc} numero={numeroDoc} idioma={idiomaDoc} />
                  <Markdown texto={docs[pestana]} />
                  <FirmaYPie agencia={agencia} para={para} idioma={idiomaDoc} />
                </div>
              ) : (
                <>
                  <EstiloImpresion izquierda={[agencia.nombre_comercial, titulos[pestana].titulo].filter(Boolean).join(" · ")} idioma={idiomaDoc} />
                  <Markdown texto={docs[pestana]} />
                </>
              )}
            </article>
            <p className="mx-auto mt-2 max-w-4xl text-center text-[11px] text-slate-500 print:hidden">{t.comun.consejoPdf}</p>
          </div>
        </section>
      </div>
    </div>
  );
}
