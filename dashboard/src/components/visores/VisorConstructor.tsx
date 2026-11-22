"use client";

import { AlertTriangle, CheckCircle2, Download, ExternalLink, FileCode2, Monitor, Smartphone, Tablet, Workflow } from "lucide-react";
import { useState } from "react";
import type { Construccion } from "@/lib/tipos";
import { cx, Panel, Parrafo } from "../ui";

const ANCHOS = {
  escritorio: { ancho: "100%", icono: Monitor, etiqueta: "Escritorio" },
  tablet: { ancho: "820px", icono: Tablet, etiqueta: "Tablet" },
  movil: { ancho: "390px", icono: Smartphone, etiqueta: "Móvil" },
} as const;
type Dispositivo = keyof typeof ANCHOS;

function hash(texto: string): number {
  let h = 0;
  for (let i = 0; i < texto.length; i++) h = (h * 31 + texto.charCodeAt(i)) | 0;
  return h >>> 0;
}

function descargar(nombre: string, contenido: string, tipo: string) {
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function VisorConstructor({ datos, proyectoId }: { datos: Construccion; proyectoId: number }) {
  const [dispositivo, setDispositivo] = useState<Dispositivo>("escritorio");
  const html = datos.landing_html ?? "";
  const flujo = datos.n8n_workflow_json;
  const avisos = datos.control_calidad?.avisos ?? [];
  // Igual que exportar_construccion.py: orden de ejecución v1 garantizado.
  const flujoExportable = flujo ? { ...flujo, settings: { ...(flujo.settings ?? {}), executionOrder: "v1" } } : null;
  const nodos = (flujo?.nodes ?? []).filter((n) => !/stickyNote/i.test(n.type ?? ""));
  // La landing se sirve desde /api/proyectos/:id/landing (no srcdoc: el CDN de Tailwind no pinta ahí).
  // "v" cambia cuando cambia el HTML, para que el iframe se recargue tras re-ejecutar /construir.
  const urlLanding = `/api/proyectos/${proyectoId}/landing?v=${hash(html)}`;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={!flujoExportable}
          onClick={() => descargar(`flujo_operativo_n8n_proyecto_${proyectoId}.json`, JSON.stringify(flujoExportable, null, 2), "application/json")}
          className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 to-fuchsia-600 px-4 py-2.5 text-sm font-medium text-white shadow-lg shadow-fuchsia-950/50 hover:brightness-110 disabled:opacity-40"
        >
          <Download className="size-4" /> Descargar flujo n8n (.json)
        </button>
        <button
          type="button"
          disabled={!html}
          onClick={() => descargar(`landing_proyecto_${proyectoId}.html`, html, "text/html")}
          className="flex items-center gap-2 rounded-xl border border-purple-500/40 px-4 py-2.5 text-sm text-purple-200 hover:bg-purple-500/10 disabled:opacity-40"
        >
          <FileCode2 className="size-4" /> Descargar landing (.html)
        </button>
        <button
          type="button"
          disabled={!html}
          onClick={() => window.open(urlLanding, "_blank", "noopener")}
          className="flex items-center gap-2 rounded-xl border border-purple-500/40 px-4 py-2.5 text-sm text-purple-200 hover:bg-purple-500/10 disabled:opacity-40"
        >
          <ExternalLink className="size-4" /> Abrir en pestaña
        </button>
        <span className="ml-auto flex items-center gap-1.5 text-xs">
          {avisos.length ? (
            <span className="flex items-center gap-1.5 text-amber-300"><AlertTriangle className="size-4" /> {avisos.length} aviso(s) de calidad</span>
          ) : (
            <span className="flex items-center gap-1.5 text-emerald-300"><CheckCircle2 className="size-4" /> Control de calidad sin avisos</span>
          )}
        </span>
      </div>

      {avisos.length > 0 && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/5 p-4">
          <ul className="list-disc space-y-1 pl-5 text-sm text-amber-200">{avisos.map((a) => <li key={a}>{a}</li>)}</ul>
        </div>
      )}

      <Panel
        titulo="Vista previa de la landing"
        icono={<Monitor className="size-4" />}
        accion={
          <div className="flex gap-1 rounded-lg border border-borde bg-black/30 p-0.5">
            {(Object.keys(ANCHOS) as Dispositivo[]).map((d) => {
              const Icono = ANCHOS[d].icono;
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDispositivo(d)}
                  title={ANCHOS[d].etiqueta}
                  className={cx("rounded-md p-1.5 transition", dispositivo === d ? "bg-purple-600 text-white" : "text-slate-400 hover:text-white")}
                >
                  <Icono className="size-4" />
                </button>
              );
            })}
          </div>
        }
      >
        <div className="flex justify-center rounded-xl bg-black/40 p-3">
          {/* sandbox sin allow-same-origin: la landing (Tailwind CDN + su script de formulario) corre aislada del dashboard */}
          <iframe
            title={`Landing proyecto ${proyectoId}`}
            src={urlLanding}
            sandbox="allow-scripts allow-forms allow-popups"
            className="h-[720px] rounded-lg border border-borde bg-white transition-all"
            style={{ width: ANCHOS[dispositivo].ancho, maxWidth: "100%" }}
          />
        </div>
      </Panel>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel titulo="Instrucciones de despliegue" icono={<FileCode2 className="size-4" />}>
          <Parrafo>{datos.resumen_construccion?.instrucciones_despliegue?.replace(/\s(\d+\))/g, "\n$1")}</Parrafo>
        </Panel>
        <Panel titulo={flujo?.name ?? "Flujo n8n"} icono={<Workflow className="size-4" />}>
          <div className="mb-3 flex flex-wrap gap-2 text-xs text-slate-400">
            <span>{nodos.length} nodos</span>
            {typeof flujo?.settings?.timezone === "string" && <span>· {flujo.settings.timezone}</span>}
          </div>
          <ol className="space-y-1.5">
            {nodos.map((n, i) => (
              <li key={i} className="flex items-center justify-between gap-3 rounded-lg bg-black/30 px-3 py-2 text-sm">
                <span className="text-slate-200">{n.name}</span>
                <code className="truncate text-xs text-purple-300">{(n.type ?? "").replace(/^.*\./, "")}</code>
              </li>
            ))}
          </ol>
        </Panel>
      </div>
    </div>
  );
}
