"use client";

import { AlertTriangle, Check, CheckCircle2, Copy, Download, ExternalLink, FileQuestion, Globe, Lock, Printer, X } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { propuestaAMarkdown } from "@/lib/crm/propuesta";
import { documentoCompletoMd } from "@/lib/propuestas/comun";
import type { PropuestaPersonalizada } from "@/lib/crm/tipos";
import { useT } from "@/lib/i18n/idioma";
import { BOTON_NEON } from "../diagnostico/estilosConsultor";
import Markdown from "../diagnostico/Markdown";
import { estiloMarca, FirmaYPie, Membrete, type Destinatario } from "../propuestas/Membrete";
import { useAgencia } from "../propuestas/useAgencia";
import { cx } from "../ui";

const slug = (t: string) =>
  t.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w]+/g, "_").replace(/^_|_$/g, "").slice(0, 40) || "propuesta";

function Lista({ items, vacio }: { items?: string[]; vacio: string }) {
  return items?.length ? (
    <ul className="list-disc space-y-1.5 pl-5 text-sm text-slate-300">
      {items.map((x, i) => (
        <li key={i}>{x}</li>
      ))}
    </ul>
  ) : (
    <p className="text-sm text-slate-500 italic">{vacio}</p>
  );
}

/**
 * Visor de la propuesta personalizada (Agente 4.2). A la izquierda, el documento para el cliente
 * (papel blanco, igual que el PDF); a la derecha, la parte interna, que nunca se exporta.
 */
export default function PropuestaIA({ propuesta, negocio, fecha, para, numero, leadId, onCerrar }: {
  propuesta: PropuestaPersonalizada;
  negocio: string;
  fecha: string | null;
  /** Destinatario del membrete (empresa, contacto, email, teléfono). */
  para: Destinatario;
  /** Nº de propuesta que aparece en el membrete. */
  numero: string;
  /** Para "Abrir para imprimir" (/propuesta/<leadId>: la propuesta sola en la página). */
  leadId: string;
  onCerrar: () => void;
}) {
  const t = useT();
  const c = t.crm;
  const agencia = useAgencia();
  const m = propuesta.meta ?? {};
  const idioma = m.idioma === "en" ? "en" : "es";
  const fechaDoc = fecha ? new Date(fecha) : new Date();
  const cuerpo = propuestaAMarkdown(propuesta);
  // Lo que se copia o descarga lleva también el membrete y la firma (en texto).
  const md = documentoCompletoMd(cuerpo, agencia, para, fechaDoc, numero, idioma);
  const documento = (
    <div style={estiloMarca(agencia)}>
      <Membrete agencia={agencia} para={para} fecha={fechaDoc} numero={numero} idioma={idioma} />
      <Markdown texto={cuerpo} />
      <FirmaYPie agencia={agencia} para={para} idioma={idioma} />
    </div>
  );
  const [copiado, setCopiado] = useState(false);
  const [montado, setMontado] = useState(false);

  useEffect(() => {
    // El portal de impresión necesita document.body: se monta tras hidratar.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMontado(true);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onCerrar();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onCerrar]);

  const imprimir = () => {
    // Solo se imprime #hoja-impresion (portal directo en <body>), así el PDF sale completo en varias páginas.
    document.body.classList.add("imprimir-hoja");
    const limpiar = () => {
      document.body.classList.remove("imprimir-hoja");
      window.removeEventListener("afterprint", limpiar);
    };
    window.addEventListener("afterprint", limpiar);
    window.print();
  };

  const descargar = () => {
    const url = URL.createObjectURL(new Blob([md], { type: "text/markdown;charset=utf-8" }));
    Object.assign(document.createElement("a"), { href: url, download: `${slug(negocio)}_${c.archivoPropuesta}.md` }).click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-black/80 backdrop-blur-sm print:hidden" role="dialog" aria-modal="true" aria-label={c.propuestaIa}>
      <header className="flex flex-wrap items-center gap-2 border-b border-borde bg-fondo px-5 py-3">
        <div className="min-w-0">
          <h2 className="truncate font-semibold text-white">{c.propuestaIa} · {negocio}</h2>
          {fecha && <p className="text-xs text-slate-500">{c.generadaEl(new Date(fecha).toLocaleString(t.locale, { dateStyle: "medium", timeStyle: "short" }))}</p>}
        </div>
        <div className="ml-auto flex flex-wrap gap-2">
          <button
            type="button"
            onClick={async () => {
              await navigator.clipboard.writeText(md);
              setCopiado(true);
              setTimeout(() => setCopiado(false), 1500);
            }}
            className={BOTON_NEON}
          >
            {copiado ? <Check className="size-4 text-emerald-400" /> : <Copy className="size-4" />} {copiado ? t.comun.copiado : t.detalle.copiarMd}
          </button>
          <button type="button" onClick={descargar} className={BOTON_NEON}>
            <Download className="size-4" /> .MD
          </button>
          <button type="button" onClick={imprimir} className={BOTON_NEON} title={t.comun.consejoPdf}>
            <Printer className="size-4" /> PDF
          </button>
          <a href={`/propuesta/${leadId}`} target="_blank" rel="noopener" className={BOTON_NEON} title={c.abrirImprimirAyuda}>
            <ExternalLink className="size-4" /> {c.abrirImprimir}
          </a>
          <button type="button" onClick={onCerrar} className="grid size-10 place-items-center rounded-xl text-slate-400 hover:bg-white/5 hover:text-white" aria-label={t.comun.cerrar}>
            <X className="size-5" />
          </button>
        </div>
      </header>

      <div className="grid min-h-0 flex-1 gap-5 overflow-y-auto p-5 lg:grid-cols-[1fr_380px] lg:overflow-hidden">
        {/* Documento para el cliente */}
        <div className="min-h-0 lg:overflow-y-auto">
          <article lang={idioma} className="mx-auto max-w-4xl rounded-xl bg-white px-6 py-8 shadow-2xl shadow-black/40 sm:px-12">
            {documento}
          </article>
          <p className="mx-auto mt-2 max-w-4xl text-center text-[11px] text-slate-500">{t.comun.consejoPdf}</p>
        </div>

        {/* Parte interna: nunca se exporta */}
        <aside className="min-h-0 space-y-4 rounded-2xl border border-amber-500/40 bg-amber-500/5 p-4 lg:overflow-y-auto">
          <h3 className="flex items-center gap-2 text-sm font-semibold tracking-wide text-amber-300 uppercase">
            <Lock className="size-4" /> {c.soloParaTi}
          </h3>
          <p className="text-xs text-amber-200/70">{c.soloParaTiAyuda}</p>
          <div className="flex flex-wrap gap-1.5 text-[11px]">
            <span className="rounded-full border border-borde px-2 py-0.5 text-slate-300">{(m.idioma ?? "es").toUpperCase()} · {m.moneda}</span>
            {m.con_contrato && <span className="rounded-full border border-emerald-500/40 px-2 py-0.5 text-emerald-300">{c.usoContrato}</span>}
            {m.con_diagnostico && <span className="rounded-full border border-emerald-500/40 px-2 py-0.5 text-emerald-300">{c.usoDiagnostico}</span>}
            {m.web_leida ? (
              <span className="flex items-center gap-1 rounded-full border border-emerald-500/40 px-2 py-0.5 text-emerald-300"><Globe className="size-3" /> {c.webLeida}</span>
            ) : (
              <span className="flex items-center gap-1 rounded-full border border-slate-600 px-2 py-0.5 text-slate-400"><Globe className="size-3" /> {c.webNoLeida}</span>
            )}
            {m.datos_suficientes === false && (
              <span className="flex items-center gap-1 rounded-full border border-amber-500/50 px-2 py-0.5 text-amber-300"><AlertTriangle className="size-3" /> {c.pocosDatos}</span>
            )}
          </div>

          <section>
            <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-emerald-300 uppercase"><CheckCircle2 className="size-3.5" /> {c.supuestosResueltos}</h4>
            {propuesta.supuestos_resueltos?.length ? (
              <ul className="space-y-2">
                {propuesta.supuestos_resueltos.map((s, i) => (
                  <li key={i} className="rounded-lg bg-black/30 p-2.5 text-sm">
                    <p className="text-slate-400 line-through decoration-slate-600">{s.supuesto}</p>
                    <p className="text-slate-200">→ {s.resolucion}</p>
                    {s.fuente && <p className="mt-0.5 text-[11px] text-emerald-300/80">{s.fuente}</p>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-500 italic">{c.ninguno}</p>
            )}
          </section>

          <section>
            <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-amber-300 uppercase"><FileQuestion className="size-3.5" /> {c.pendientesConfirmar}</h4>
            <Lista items={propuesta.pendientes_confirmar} vacio={c.ninguno} />
          </section>

          <section>
            <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-emerald-300 uppercase"><Lock className="size-3.5" /> {t.comercial.notasInternas}</h4>
            <Lista items={propuesta.notas_internas} vacio={c.ninguno} />
          </section>
        </aside>
      </div>

      {/* Copia para imprimir: fuera del modal (que tiene scroll y recortaría el PDF a una página). */}
      {montado &&
        createPortal(
          <div id="hoja-impresion" className={cx("hidden bg-white text-slate-900 print:block")} lang={idioma}>
            {documento}
          </div>,
          document.body,
        )}
    </div>
  );
}
