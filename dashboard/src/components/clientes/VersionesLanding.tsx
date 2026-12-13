"use client";

// Ajustar la landing conservando el diseño, y volver a versiones anteriores de los entregables.
import { History, Loader2, RotateCcw, Wand2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useT } from "@/lib/i18n/idioma";
import { BOTON_NEON } from "../diagnostico/estilosConsultor";

type Api = (url: string, init?: RequestInit) => Promise<unknown>;
interface Version { id: string; created_at: string; construccion_fecha: string | null; origen: string | null }

export default function VersionesLanding({ clienteId, conLanding, api, onCambio, onError }: {
  clienteId: string;
  conLanding: boolean;
  api: Api;
  /** Tras ajustar o restaurar: recargar el cliente y la vista previa. */
  onCambio: () => Promise<void>;
  onError: (e: unknown) => void;
}) {
  const t = useT();
  const v = t.clientes.versiones;
  const [versiones, setVersiones] = useState<Version[] | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [cambios, setCambios] = useState("");
  const [ocupado, setOcupado] = useState<"ajuste" | string | null>(null);

  const cargar = useCallback(
    () =>
      (api(`/api/clientes/${clienteId}/versiones`) as Promise<{ versiones: Version[] }>)
        .then((d) => {
          setVersiones(d.versiones);
          setAviso(null);
        })
        .catch((e) => setAviso((e as Error).message)),
    [api, clienteId],
  );
  useEffect(() => {
    void cargar();
  }, [cargar]);

  const hacer = async (clave: string, accion: () => Promise<unknown>) => {
    setOcupado(clave);
    try {
      await accion();
      await onCambio();
      await cargar();
      return true;
    } catch (e) {
      onError(e);
      return false;
    } finally {
      setOcupado(null);
    }
  };

  const ajustar = async () => {
    if (await hacer("ajuste", () => api(`/api/clientes/${clienteId}/landing/ajustar`, { method: "POST", body: JSON.stringify({ cambios }) }))) setCambios("");
  };
  const restaurar = (id: string) => {
    if (confirm(v.confirmarRestaurar)) void hacer(id, () => api(`/api/clientes/${clienteId}/versiones`, { method: "POST", body: JSON.stringify({ version_id: id }) }));
  };
  const fecha = (s: string) => new Date(s).toLocaleString(t.locale, { dateStyle: "medium", timeStyle: "short" });

  return (
    <div className="space-y-3 rounded-xl border border-borde bg-panel/40 p-3">
      {aviso && <p className="text-xs text-amber-300">{aviso}</p>}
      {conLanding && !aviso && (
        <div className="space-y-2">
          <label className="block text-sm text-slate-200">
            {v.ajustarTitulo}
            <span className="block text-xs text-slate-500">{v.ajustarAyuda}</span>
            <textarea
              value={cambios}
              maxLength={1500}
              rows={3}
              disabled={!!ocupado}
              onChange={(e) => setCambios(e.target.value)}
              placeholder={v.ejemplo}
              className="mt-1.5 w-full rounded-lg border border-borde bg-black/30 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={ajustar} disabled={!!ocupado || cambios.trim().length < 5} className={BOTON_NEON}>
              {ocupado === "ajuste" ? <Loader2 className="size-4 animate-spin" /> : <Wand2 className="size-4" />} {v.aplicar}
            </button>
            {ocupado === "ajuste" && <span className="text-xs text-cyan-200">{v.aplicando}</span>}
          </div>
        </div>
      )}
      {versiones && (
        <div>
          <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-slate-400 uppercase">
            <History className="size-3.5" /> {v.titulo}
          </p>
          {versiones.length === 0 ? (
            <p className="text-xs text-slate-500">{v.vacio}</p>
          ) : (
            <ul className="space-y-1.5">
              {versiones.map((x) => (
                <li key={x.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-300">
                  <span>{fecha(x.construccion_fecha ?? x.created_at)}</span>
                  {x.origen && <span className="max-w-[18rem] truncate text-slate-500" title={x.origen}>{x.origen}</span>}
                  <a href={`/api/clientes/${clienteId}/landing?version=${x.id}`} target="_blank" rel="noopener" className="ml-auto text-cyan-300 hover:underline">
                    {v.ver}
                  </a>
                  <button type="button" onClick={() => restaurar(x.id)} disabled={!!ocupado} className="flex items-center gap-1 text-emerald-300 hover:underline disabled:opacity-50">
                    {ocupado === x.id ? <Loader2 className="size-3.5 animate-spin" /> : <RotateCcw className="size-3.5" />} {v.restaurar}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
