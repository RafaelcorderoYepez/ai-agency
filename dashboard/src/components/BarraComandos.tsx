"use client";

import { ChevronUp, Loader2, Terminal } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { AGENTES, SUBAGENTE_DIAGNOSTICO } from "@/lib/agentes";
import { useT } from "@/lib/i18n/idioma";
import { cx } from "./ui";

export interface LineaLog {
  id: number;
  tipo: "cmd" | "info" | "ok" | "error";
  texto: string;
  hora: string;
}


const COLOR: Record<LineaLog["tipo"], string> = {
  cmd: "text-fuchsia-300",
  info: "text-slate-400",
  ok: "text-emerald-300",
  error: "text-rose-300",
};

export default function BarraComandos({ log, ocupado, onComando }: {
  log: LineaLog[];
  ocupado: boolean;
  onComando: (texto: string) => void;
}) {
  const [texto, setTexto] = useState("");
  // Contraída por defecto para no ocupar media pantalla; se abre sola cuando llega una línea nueva al log.
  const [abierta, setAbierta] = useState(false);
  const lineasVistas = useRef(log.length);
  const [historial, setHistorial] = useState<string[]>([]);
  const [posHistorial, setPosHistorial] = useState(-1);
  const fin = useRef<HTMLDivElement>(null);
  const t = useT();
  const COMANDOS = [
    ...[...AGENTES, SUBAGENTE_DIAGNOSTICO].map((a) => ({ comando: a.comando, ayuda: `${a.numero}. ${t.agentes[a.numero].nombre}` })),
    { comando: "/ayuda", ayuda: t.consola.ayudaComando },
    { comando: "/limpiar", ayuda: t.consola.limpiarComando },
  ];

  useEffect(() => {
    if (log.length > lineasVistas.current) {
      setAbierta(true);
    }
    lineasVistas.current = log.length;
  }, [log.length]);

  useEffect(() => {
    fin.current?.scrollIntoView({ block: "end" });
  }, [log, abierta]);

  const sugerencias = texto.startsWith("/") && !texto.includes(" ")
    ? COMANDOS.filter((c) => c.comando.startsWith(texto.toLowerCase()) && c.comando !== texto.toLowerCase())
    : [];

  function enviar(valor: string) {
    const v = valor.trim();
    if (!v) return;
    onComando(v);
    setHistorial((h) => [...h.filter((x) => x !== v), v].slice(-30));
    setPosHistorial(-1);
    setTexto("");
  }

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-purple-500/30 bg-[#06030e]/95 font-mono backdrop-blur-xl">
      <div className="mx-auto max-w-[1500px] px-6">
        <button
          type="button"
          onClick={() => setAbierta((a) => !a)}
          className="flex w-full items-center gap-2 py-2 text-xs text-purple-300/80 hover:text-purple-200"
        >
          <Terminal className="size-3.5" /> {t.consola.titulo}
          {ocupado && <Loader2 className="size-3.5 animate-spin text-fuchsia-400" />}
          <ChevronUp className={cx("ml-auto size-4 transition", !abierta && "rotate-180")} />
        </button>

        {abierta && (
          <div className="h-32 overflow-y-auto pb-1 text-xs leading-relaxed">
            {!log.length && (
              <p className="text-slate-600">
                {t.consola.escribe} {AGENTES.map((a) => a.comando).join(" · ")} · /ayuda
              </p>
            )}
            {log.map((l) => (
              <div key={l.id} className="flex gap-3">
                <span className="shrink-0 text-slate-600">{l.hora}</span>
                <span className={cx("break-words whitespace-pre-wrap", COLOR[l.tipo])}>{l.texto}</span>
              </div>
            ))}
            <div ref={fin} />
          </div>
        )}

        <form
          className="relative flex items-center gap-2 border-t border-borde py-3"
          onSubmit={(e) => {
            e.preventDefault();
            enviar(sugerencias.length === 1 ? sugerencias[0].comando : texto);
          }}
        >
          {sugerencias.length > 0 && (
            <div className="absolute bottom-full left-0 mb-2 min-w-72 rounded-xl border border-purple-500/40 bg-panel p-1 shadow-xl">
              {sugerencias.map((s) => (
                <button
                  key={s.comando}
                  type="button"
                  onClick={() => enviar(s.comando)}
                  className="flex w-full items-center justify-between gap-6 rounded-lg px-3 py-1.5 text-left text-sm hover:bg-purple-500/15"
                >
                  <span className="text-fuchsia-300">{s.comando}</span>
                  <span className="text-xs text-slate-500">{s.ayuda}</span>
                </button>
              ))}
            </div>
          )}
          <span className="text-sm text-emerald-400">agencia@ia</span>
          <span className="text-sm text-slate-500">:~$</span>
          <input
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Tab" && sugerencias.length) {
                e.preventDefault();
                setTexto(sugerencias[0].comando);
              } else if (e.key === "ArrowUp" && historial.length) {
                e.preventDefault();
                const p = posHistorial < 0 ? historial.length - 1 : Math.max(0, posHistorial - 1);
                setPosHistorial(p);
                setTexto(historial[p]);
              } else if (e.key === "ArrowDown" && posHistorial >= 0) {
                e.preventDefault();
                const p = posHistorial + 1;
                if (p >= historial.length) {
                  setPosHistorial(-1);
                  setTexto("");
                } else {
                  setPosHistorial(p);
                  setTexto(historial[p]);
                }
              }
            }}
            placeholder="/research, /copy, /prospectar, /propuesta, /construir…"
            spellCheck={false}
            className="flex-1 bg-transparent text-sm text-slate-100 caret-fuchsia-400 outline-none placeholder:text-slate-700"
          />
        </form>
      </div>
    </div>
  );
}
