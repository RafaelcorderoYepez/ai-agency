"use client";

import { Loader2, LockKeyhole, Sparkles } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { SelectorIdioma, useT } from "@/lib/i18n/idioma";

/** Solo rutas internas: evita redirecciones abiertas (?siguiente=//otro-sitio.com). */
function destinoSeguro(v: string | null): string {
  return v && v.startsWith("/") && !v.startsWith("//") && !v.startsWith("/\\") ? v : "/";
}

export default function FormLogin() {
  const siguiente = destinoSeguro(useSearchParams().get("siguiente"));
  const t = useT().login;
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  return (
    <div className="relative grid min-h-screen place-items-center p-5">
      <div className="absolute top-5 right-5">
        <SelectorIdioma variante="neon" />
      </div>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setCargando(true);
          setError(null);
          try {
            const res = await fetch("/api/diagnostico/sesion", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ password }),
            });
            const j = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(j.error ?? `Error ${res.status}`);
            window.location.assign(siguiente); // navegación completa: el proxy ya ve la cookie
          } catch (err) {
            setError((err as Error).message);
            setCargando(false);
          }
        }}
        className="w-full max-w-sm rounded-2xl border border-borde bg-panel/80 p-8 shadow-2xl shadow-fuchsia-950/40 backdrop-blur"
      >
        <div className="mb-6 flex items-center gap-3">
          <div className="grid size-11 place-items-center rounded-xl bg-gradient-to-br from-purple-500 to-fuchsia-600 shadow-lg shadow-fuchsia-900/50">
            <Sparkles className="size-5 text-white" />
          </div>
          <div>
            <h1 className="font-bold text-white">{t.titulo}</h1>
            <p className="text-xs text-purple-300/70">{t.subtitulo}</p>
          </div>
        </div>
        <label htmlFor="pw" className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-purple-200">
          <LockKeyhole className="size-3.5" /> {t.contrasena}
        </label>
        <input
          id="pw"
          type="password"
          autoFocus
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full rounded-xl border border-borde bg-black/40 px-3.5 py-2.5 text-white outline-none focus:border-fuchsia-400"
        />
        {error && <p role="alert" className="mt-3 text-sm text-rose-300">{error}</p>}
        <button
          type="submit"
          disabled={cargando || !password}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 to-fuchsia-600 px-4 py-2.5 font-medium text-white shadow-lg shadow-fuchsia-950/50 transition hover:brightness-110 disabled:opacity-50"
        >
          {cargando && <Loader2 className="size-4 animate-spin" />} {t.entrar}
        </button>
      </form>
    </div>
  );
}
