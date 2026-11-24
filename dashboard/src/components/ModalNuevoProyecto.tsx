"use client";

import { Loader2, Sparkles, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n/idioma";
import type { ProyectoResumen } from "@/lib/tipos";

export default function ModalNuevoProyecto({ onCerrar, onCreado }: {
  onCerrar: () => void;
  onCreado: (p: ProyectoResumen) => void;
}) {
  const t = useT();
  const m = t.modal;
  const [nicho, setNicho] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && !enviando && onCerrar();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [enviando, onCerrar]);

  async function crear(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setError(null);
    try {
      const res = await fetch("/api/proyectos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nicho_objetivo: nicho }),
      });
      const datos = await res.json();
      if (!res.ok) throw new Error(datos.error ?? `Error ${res.status}`);
      onCreado(datos);
    } catch (err) {
      setError((err as Error).message);
      setEnviando(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur-sm" onClick={() => !enviando && onCerrar()}>
      <form
        onSubmit={crear}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl border border-emerald-500/40 bg-panel p-6 shadow-2xl shadow-cyan-950/60"
      >
        <div className="mb-5 flex items-start justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
              <Sparkles className="size-5 text-cyan-400" /> {m.titulo}
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              {m.descripcionAntes} <code className="text-cyan-300">pendiente</code>, {m.descripcionListo}{" "}
              <code className="text-cyan-300">/research</code>.
            </p>
          </div>
          <button type="button" onClick={onCerrar} className="text-slate-500 hover:text-white" aria-label={t.comun.cerrar}>
            <X className="size-5" />
          </button>
        </div>

        <label className="mb-2 block text-xs font-medium tracking-wide text-emerald-300 uppercase">{m.etiqueta}</label>
        <input
          autoFocus
          value={nicho}
          onChange={(e) => setNicho(e.target.value)}
          placeholder={m.placeholder}
          maxLength={200}
          className="w-full rounded-xl border border-borde bg-black/40 px-4 py-3 text-slate-100 outline-none placeholder:text-slate-600 focus:border-cyan-400"
        />
        <div className="mt-3 flex flex-wrap gap-2">
          {m.ejemplos.map((e) => (
            <button
              key={e}
              type="button"
              onClick={() => setNicho(e)}
              className="rounded-full border border-borde px-3 py-1 text-xs text-slate-400 hover:border-emerald-400 hover:text-slate-200"
            >
              {e}
            </button>
          ))}
        </div>

        {error && <p className="mt-4 rounded-lg bg-rose-500/10 px-3 py-2 text-sm text-rose-300">{error}</p>}

        <div className="mt-6 flex justify-end gap-3">
          <button type="button" onClick={onCerrar} disabled={enviando} className="rounded-xl px-4 py-2 text-sm text-slate-400 hover:text-white">
            {t.comun.cancelar}
          </button>
          <button
            type="submit"
            disabled={enviando || nicho.trim().length < 5}
            className="flex items-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 px-5 py-2 text-sm font-medium text-malla-tinta disabled:opacity-40"
          >
            {enviando && <Loader2 className="size-4 animate-spin" />}
            {m.crear}
          </button>
        </div>
      </form>
    </div>
  );
}
