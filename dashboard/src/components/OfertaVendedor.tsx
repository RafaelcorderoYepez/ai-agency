"use client";

import { Loader2, Plus, Store, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { LIMITES_OFERTA, OFERTA_VACIA, type OfertaVendedor } from "@/lib/crm/oferta";
import { useT } from "@/lib/i18n/idioma";

const CAMPO = "w-full rounded-xl border border-borde bg-black/40 px-3 py-2 text-sm text-slate-100 outline-none placeholder:text-slate-600 focus:border-cyan-400";
const ETIQUETA = "mb-1 block text-xs font-medium tracking-wide text-emerald-300 uppercase";

/** Ficha de lo que vende la empresa que usa la herramienta (modo vendedor). Se guarda por proyecto. */
export default function OfertaVendedorModal({ proyectoId, onCerrar, onGuardada }: {
  proyectoId: number;
  onCerrar: () => void;
  onGuardada: (oferta: OfertaVendedor | null) => void;
}) {
  const t = useT();
  const o = t.ofertaVendedor;
  const [form, setForm] = useState<OfertaVendedor | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    fetch(`/api/proyectos/${proyectoId}/oferta`)
      .then((r) => r.json())
      .then((d) => {
        if (!vivo) return;
        if (d.error) setError(d.error);
        if (d.aviso) setAviso(d.aviso);
        setForm(d.oferta ?? OFERTA_VACIA);
      })
      .catch((e) => vivo && setError((e as Error).message));
    return () => {
      vivo = false;
    };
  }, [proyectoId]);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && !guardando && onCerrar();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [guardando, onCerrar]);

  async function enviar(oferta: OfertaVendedor | null) {
    setGuardando(true);
    setError(null);
    try {
      const res = await fetch(`/api/proyectos/${proyectoId}/oferta`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ oferta }),
      });
      const datos = await res.json();
      if (!res.ok) throw new Error(datos.error ?? `Error ${res.status}`);
      onGuardada(datos.oferta ?? null);
    } catch (e) {
      setError((e as Error).message);
      setGuardando(false);
    }
  }

  const cambiar = (parcial: Partial<OfertaVendedor>) => setForm((f) => (f ? { ...f, ...parcial } : f));
  const cambiarServicio = (i: number, parcial: Partial<OfertaVendedor["servicios"][number]>) =>
    setForm((f) => (f ? { ...f, servicios: f.servicios.map((s, j) => (j === i ? { ...s, ...parcial } : s)) } : f));

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur-sm" onClick={() => !guardando && onCerrar()}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (form) void enviar(form);
        }}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-emerald-500/40 bg-panel p-6 shadow-2xl shadow-cyan-950/60"
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
              <Store className="size-5 text-cyan-400" /> {o.titulo}
            </h2>
            <p className="mt-1 text-sm text-slate-400">{o.ayuda}</p>
          </div>
          <button type="button" onClick={onCerrar} className="text-slate-500 hover:text-white" aria-label={t.comun.cerrar}>
            <X className="size-5" />
          </button>
        </div>

        {!form ? (
          <p className="flex items-center gap-2 py-8 text-sm text-slate-400">
            <Loader2 className="size-4 animate-spin" /> {o.cargando}
          </p>
        ) : (
          <div className="space-y-4">
            <div>
              <label className={ETIQUETA}>{o.nombre}</label>
              <input value={form.nombre_comercial} maxLength={80} onChange={(e) => cambiar({ nombre_comercial: e.target.value })} className={CAMPO} />
            </div>
            <div>
              <label className={ETIQUETA}>{o.queVende}</label>
              <input value={form.que_vende} maxLength={400} placeholder={o.queVendePh} onChange={(e) => cambiar({ que_vende: e.target.value })} className={CAMPO} />
            </div>

            <div>
              <label className={ETIQUETA}>{o.servicios}</label>
              <div className="space-y-2">
                {form.servicios.map((s, i) => (
                  <div key={i} className="grid grid-cols-1 gap-2 rounded-xl border border-borde p-2 sm:grid-cols-[1fr_1.4fr_9rem_auto]">
                    <input value={s.nombre} maxLength={80} placeholder={o.servicioNombre} aria-label={o.servicioNombre} onChange={(e) => cambiarServicio(i, { nombre: e.target.value })} className={CAMPO} />
                    <input value={s.descripcion} maxLength={240} placeholder={o.servicioDescripcion} aria-label={o.servicioDescripcion} onChange={(e) => cambiarServicio(i, { descripcion: e.target.value })} className={CAMPO} />
                    <input value={s.precio_referencial} maxLength={60} placeholder={o.servicioPrecio} aria-label={o.servicioPrecio} onChange={(e) => cambiarServicio(i, { precio_referencial: e.target.value })} className={CAMPO} />
                    <button
                      type="button"
                      onClick={() => cambiar({ servicios: form.servicios.filter((_, j) => j !== i) })}
                      className="grid place-items-center rounded-lg px-2 text-slate-500 hover:text-rose-300"
                      aria-label={o.quitar}
                      title={o.quitar}
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                ))}
              </div>
              {form.servicios.length < LIMITES_OFERTA.servicios && (
                <button
                  type="button"
                  onClick={() => cambiar({ servicios: [...form.servicios, { nombre: "", descripcion: "", precio_referencial: "" }] })}
                  className="mt-2 flex items-center gap-1 text-sm text-cyan-300 hover:text-cyan-200"
                >
                  <Plus className="size-4" /> {o.agregarServicio}
                </button>
              )}
            </div>

            <div>
              <label className={ETIQUETA}>{o.diferenciadores}</label>
              <textarea
                rows={3}
                value={form.diferenciadores.join("\n")}
                onChange={(e) => cambiar({ diferenciadores: e.target.value.split("\n").slice(0, LIMITES_OFERTA.diferenciadores) })}
                className={CAMPO}
              />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className={ETIQUETA}>{o.zona}</label>
                <input value={form.zona} maxLength={160} onChange={(e) => cambiar({ zona: e.target.value })} className={CAMPO} />
              </div>
              <div>
                <label className={ETIQUETA}>{o.condiciones}</label>
                <input value={form.condiciones} maxLength={400} onChange={(e) => cambiar({ condiciones: e.target.value })} className={CAMPO} />
              </div>
            </div>
          </div>
        )}

        {aviso && <p className="mt-4 rounded-lg bg-amber-500/10 px-3 py-2 text-sm text-amber-200">{aviso}</p>}
        {error && <p className="mt-4 rounded-lg bg-rose-500/10 px-3 py-2 text-sm text-rose-300">{error}</p>}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <button type="button" disabled={guardando || !form} onClick={() => void enviar(null)} className="text-sm text-slate-400 hover:text-white disabled:opacity-40">
            {o.quitarFicha}
          </button>
          <div className="flex gap-3">
            <button type="button" onClick={onCerrar} disabled={guardando} className="rounded-xl px-4 py-2 text-sm text-slate-400 hover:text-white">
              {t.comun.cancelar}
            </button>
            <button type="submit" disabled={guardando || !form} className="flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2 text-sm font-medium text-malla-tinta hover:bg-emerald-400 disabled:opacity-40">
              {guardando && <Loader2 className="size-4 animate-spin" />}
              {o.guardar}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
