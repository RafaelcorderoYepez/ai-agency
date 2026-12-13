"use client";

// Entregables del Agente 5.3 en la ficha del cliente: generar/regenerar, vista previa de la landing,
// descargas (index.html y flujo n8n), módulos, configuración pendiente y avisos de calidad.
import { AlertTriangle, Boxes, Download, ExternalLink, Eye, EyeOff, Hammer, Loader2, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { alcanceIncluyeWeb, ESTADOS_CONSTRUCCION, type ClienteConPagos, type ConstruccionCliente } from "@/lib/clientes/tipos";
import { useT } from "@/lib/i18n/idioma";
import { BOTON_NEON, BOTON_PRIMARIO } from "../diagnostico/estilosConsultor";
import { cx } from "../ui";
import VersionesLanding from "./VersionesLanding";

type Api = (url: string, init?: RequestInit) => Promise<unknown>;
type Datos = ConstruccionCliente & { construccion_fecha: string };

const nombreArchivo = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9]+/g, "_").replace(/^_|_$/g, "") || "cliente";

function Lista({ titulo, children, tono = "normal" }: { titulo: string; children: React.ReactNode; tono?: "normal" | "aviso" }) {
  return (
    <div className={cx("rounded-xl border p-3", tono === "aviso" ? "border-amber-500/40 bg-amber-500/5" : "border-borde bg-panel/60")}>
      <p className={cx("mb-1.5 text-[11px] font-semibold tracking-wide uppercase", tono === "aviso" ? "text-amber-300" : "text-slate-400")}>{titulo}</p>
      {children}
    </div>
  );
}

export default function EntregablesCliente({ cliente, api, onCambio, onError }: {
  cliente: ClienteConPagos;
  api: Api;
  /** Tras generar: recargar el cliente (su estado puede haber pasado a construcción). */
  onCambio: () => Promise<void>;
  onError: (e: unknown) => void;
}) {
  const t = useT();
  const c = t.clientes;
  // Entregables cargados para una fecha de generación concreta (datos null = falló la carga).
  const [cargado, setCargado] = useState<{ fecha: string; datos: Datos | null } | null>(null);
  const [incluirLanding, setIncluirLanding] = useState(() => alcanceIncluyeWeb(cliente.alcance));
  const [inicio, setInicio] = useState<number | null>(null);
  const [ahora, setAhora] = useState(0);
  const [verLanding, setVerLanding] = useState(false);
  // Cambia con cada generación: fuerza a recargar el iframe de la vista previa.
  const [version, setVersion] = useState(0);

  const fecha = cliente.construccion_fecha ?? null;
  const datos = fecha && cargado?.fecha === fecha ? cargado.datos : null;
  const cargando = !!fecha && cargado?.fecha !== fecha;
  const generando = inicio !== null;
  const segundos = inicio !== null ? Math.max(0, Math.floor((ahora - inicio) / 1000)) : 0;

  useEffect(() => {
    if (!fecha) return;
    let vigente = true;
    (api(`/api/clientes/${cliente.id}/construccion`) as Promise<Datos>)
      .then((d) => vigente && setCargado({ fecha, datos: d }))
      .catch((e) => {
        if (!vigente) return;
        setCargado({ fecha, datos: null });
        onError(e);
      });
    return () => {
      vigente = false;
    };
  }, [api, cliente.id, fecha, onError]);

  useEffect(() => {
    if (inicio === null) return;
    const h = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(h);
  }, [inicio]);

  const permitido = ESTADOS_CONSTRUCCION.includes(cliente.estado);
  const generar = async () => {
    const regenerar = !!fecha;
    if (regenerar && !confirm(c.confirmarRegenerar)) return;
    const t0 = Date.now();
    setInicio(t0);
    setAhora(t0);
    try {
      await api(`/api/clientes/${cliente.id}/construir`, {
        method: "POST",
        body: JSON.stringify({ incluir_landing: incluirLanding, ...(regenerar ? { forzar: true } : {}) }),
      });
      await onCambio();
      setVersion((v) => v + 1);
    } catch (e) {
      onError(e);
    } finally {
      setInicio(null);
    }
  };

  const descargarFlujo = () => {
    if (!datos?.n8n_workflow_json) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(datos.n8n_workflow_json, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `flujo_n8n_${nombreArchivo(cliente.nombre_negocio)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const r = datos?.resumen_construccion ?? {};
  const meta = datos?.meta ?? {};
  const avisos = datos?.control_calidad?.avisos ?? [];
  const conLanding = meta.incluir_landing !== false && (datos?.control_calidad?.html_caracteres ?? 0) > 0;
  const urlLanding = `/api/clientes/${cliente.id}/landing`;

  // Panel de generación (sin entregables, o para regenerar).
  const controles = (
    <div className="space-y-2">
      <label className="flex items-start gap-2 text-sm text-slate-200">
        <input type="checkbox" checked={incluirLanding} onChange={(e) => setIncluirLanding(e.target.checked)} disabled={generando} className="mt-0.5 size-4 accent-cyan-500" />
        <span>
          {c.incluirLanding}
          <span className="block text-xs text-slate-500">{c.incluirLandingAyuda}</span>
        </span>
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={generar} disabled={generando || !permitido} className={fecha ? BOTON_NEON : BOTON_PRIMARIO}>
          {generando ? <Loader2 className="size-4 animate-spin" /> : fecha ? <RefreshCw className="size-4" /> : <Hammer className="size-4" />}
          {fecha ? c.regenerarEntregables : c.generarEntregables}
        </button>
        {generando && <span className="text-xs text-cyan-200">{c.generando(segundos)}</span>}
        {!generando && cliente.estado === "onboarding" && permitido && <span className="text-xs text-slate-500">{c.pasaAConstruccion}</span>}
      </div>
      {!permitido && <p className="text-xs text-amber-300/90">{c.noDisponible(c.estados[cliente.estado])}</p>}
    </div>
  );

  if (cargando) return <Loader2 className="size-5 animate-spin text-emerald-300" />;
  if (!datos) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-slate-400">{c.entregablesAyuda}</p>
        {controles}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
        <span>{c.generadosEl(new Date(datos.construccion_fecha).toLocaleString(t.locale, { dateStyle: "medium", timeStyle: "short" }))}</span>
        {meta.fuente_propuesta && <span className="rounded-full border border-borde px-2 py-0.5">{c.fuente[meta.fuente_propuesta]}</span>}
        {meta.web_leida && <span className="rounded-full border border-borde px-2 py-0.5">{c.webLeida}</span>}
        {datos.control_calidad?.nodos_flujo ? <span className="rounded-full border border-borde px-2 py-0.5">{c.nodos(datos.control_calidad.nodos_flujo)}</span> : null}
      </div>

      <div className="rounded-xl border border-borde bg-panel/40 p-3">{controles}</div>

      <div className="flex flex-wrap gap-2">
        {conLanding ? (
          <>
            <button type="button" onClick={() => setVerLanding((v) => !v)} className={BOTON_NEON}>
              {verLanding ? <EyeOff className="size-4" /> : <Eye className="size-4" />} {verLanding ? c.ocultarLanding : c.verLanding}
            </button>
            <a href={urlLanding} target="_blank" rel="noopener" className={BOTON_NEON}>
              <ExternalLink className="size-4" /> {c.abrirPestana}
            </a>
            <a href={`${urlLanding}?descargar=1`} className={BOTON_NEON}>
              <Download className="size-4" /> {c.descargarHtml}
            </a>
          </>
        ) : (
          <span className="self-center text-xs text-slate-500 italic">{c.sinLanding}</span>
        )}
        <button type="button" onClick={descargarFlujo} className={BOTON_NEON}>
          <Download className="size-4" /> {c.descargarFlujo}
        </button>
      </div>

      {verLanding && conLanding && (
        // sandbox también en el iframe (además de la cabecera CSP de la ruta).
        <iframe
          key={version}
          src={urlLanding}
          title={c.verLanding}
          sandbox="allow-scripts allow-forms allow-popups"
          className="h-[32rem] w-full rounded-xl border border-borde bg-white"
        />
      )}

      <VersionesLanding
        key={fecha}
        clienteId={cliente.id}
        conLanding={conLanding}
        api={api}
        onCambio={async () => {
          await onCambio();
          setVersion((n) => n + 1);
        }}
        onError={onError}
      />

      {avisos.length > 0 && (
        <Lista titulo={c.avisosCalidad} tono="aviso">
          <ul className="space-y-1 text-xs text-amber-100/90">
            {avisos.map((a) => (
              <li key={a} className="flex gap-1.5">
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-amber-300" /> {a}
              </li>
            ))}
          </ul>
        </Lista>
      )}

      {!!r.modulos_implementados?.length && (
        <Lista titulo={c.modulos}>
          <ul className="space-y-1.5 text-sm">
            {r.modulos_implementados.map((m, i) => (
              <li key={`${m.modulo}-${i}`} className="flex gap-2">
                <Boxes className="mt-0.5 size-4 shrink-0 text-cyan-300" />
                <span>
                  <span className="font-medium text-slate-100">{m.modulo}</span>
                  {m.disparador && <span className="ml-1.5 rounded border border-borde px-1.5 text-[11px] text-slate-400">{m.disparador}</span>}
                  {m.que_hace && <span className="block text-xs text-slate-400">{m.que_hace}</span>}
                </span>
              </li>
            ))}
          </ul>
        </Lista>
      )}

      {!!r.configuracion_pendiente?.length && (
        <Lista titulo={c.configPendiente}>
          <ul className="list-disc space-y-1 pl-5 text-sm text-slate-300">
            {r.configuracion_pendiente.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </Lista>
      )}

      {r.instrucciones_despliegue && (
        <Lista titulo={c.instrucciones}>
          <p className="text-sm whitespace-pre-wrap text-slate-300">{r.instrucciones_despliegue}</p>
        </Lista>
      )}

    </div>
  );
}
