"use client";

// Fotos del negocio que el Agente 5.3 puede usar en la landing: se leen del sitio del negocio y el consultor
// decide cuáles se usan, describe qué muestran (el agente no ve las imágenes) y puede agregar otras por dirección.
import { Check, ImageOff, Loader2, Plus, RefreshCw, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { esMovil } from "@/lib/crm/contacto";
import type { FotoWeb } from "@/lib/crm/fotosWeb";
import { logosEfectivos, sugerirLogos, tipoDe, type MarcaWeb } from "@/lib/crm/marcaWeb";
import { useT } from "@/lib/i18n/idioma";
import { BOTON_NEON, BOTON_PRIMARIO } from "../diagnostico/estilosConsultor";
import { cx } from "../ui";

type Api = (url: string, init?: RequestInit) => Promise<unknown>;
interface Datos { fecha: string | null; estado: string; sitio_web: string | null; fotos: FotoWeb[]; marca: MarcaWeb }
interface Eleccion { logo_fondo_claro: string; logo_fondo_oscuro: string; whatsapp: string; cabecera_oscura: boolean }

export default function FotosCliente({ clienteId, api, onError }: { clienteId: string; api: Api; onError: (e: unknown) => void }) {
  const t = useT();
  const f = t.clientes.fotos;
  const [datos, setDatos] = useState<Datos | null>(null);
  const [fotos, setFotos] = useState<FotoWeb[]>([]);
  const [sucio, setSucio] = useState(false);
  const [marca, setMarca] = useState<Eleccion>({ logo_fondo_claro: "", logo_fondo_oscuro: "", whatsapp: "", cabecera_oscura: false });
  const [leyendo, setLeyendo] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [guardadoOk, setGuardadoOk] = useState(false);
  const [url, setUrl] = useState("");
  const [errorUrl, setErrorUrl] = useState(false);
  const [rotas, setRotas] = useState<Set<string>>(new Set());

  const aplicar = (d: Datos) => {
    setDatos(d);
    setFotos(d.fotos);
    // Sin elección guardada se propone una, que no se usa hasta pulsar Guardar.
    const m = d.marca;
    const sinElegir = !m.logo_fondo_claro && !m.logo_fondo_oscuro;
    const s = sinElegir ? sugerirLogos(m.logos, m.blancos) : { claro: "", oscuro: "" };
    setMarca({ logo_fondo_claro: m.logo_fondo_claro ?? s.claro, logo_fondo_oscuro: m.logo_fondo_oscuro ?? s.oscuro, whatsapp: m.whatsapp ?? "", cabecera_oscura: m.cabecera_oscura ?? false });
    setSucio(!!(s.claro || s.oscuro));
  };

  useEffect(() => {
    let vigente = true;
    (api(`/api/clientes/${clienteId}/fotos`) as Promise<Datos>)
      .then((d) => vigente && aplicar(d))
      .catch((e) => vigente && onError(e));
    return () => {
      vigente = false;
    };
  }, [clienteId, api, onError]);

  const editar = (i: number, cambio: Partial<FotoWeb>) => {
    setFotos((l) => l.map((x, j) => (j === i ? { ...x, ...cambio } : x)));
    setSucio(true);
    setGuardadoOk(false);
  };

  const agregar = () => {
    const v = url.trim();
    if (!/^https?:\/\/\S+$/i.test(v)) return setErrorUrl(true);
    setErrorUrl(false);
    if (!fotos.some((x) => x.url === v)) {
      setFotos((l) => [...l, { url: v, alt: "", seccion: "", origen: "manual" }]);
      setSucio(true);
      setGuardadoOk(false);
    }
    setUrl("");
  };

  const guardar = async () => {
    setGuardando(true);
    try {
      aplicar((await api(`/api/clientes/${clienteId}/fotos`, { method: "PUT", body: JSON.stringify({ fotos, marca }) })) as Datos);
      setGuardadoOk(true);
    } catch (e) {
      onError(e);
    } finally {
      setGuardando(false);
    }
  };

  const releer = async () => {
    if (sucio && !(await guardarAntes())) return;
    setLeyendo(true);
    try {
      aplicar((await api(`/api/clientes/${clienteId}/fotos`, { method: "POST" })) as Datos);
    } catch (e) {
      onError(e);
    } finally {
      setLeyendo(false);
    }
  };
  // La relectura conserva lo guardado: se guarda antes lo que haya sin guardar para no perderlo.
  const guardarAntes = async (): Promise<boolean> => {
    try {
      await api(`/api/clientes/${clienteId}/fotos`, { method: "PUT", body: JSON.stringify({ fotos, marca }) });
      return true;
    } catch (e) {
      onError(e);
      return false;
    }
  };

  const elegir = (cambio: Partial<Eleccion>) => {
    setMarca((m) => ({ ...m, ...cambio }));
    setSucio(true);
    setGuardadoOk(false);
  };

  if (!datos) return <p className="flex items-center gap-2 text-sm text-slate-400"><Loader2 className="size-4 animate-spin" /> …</p>;
  const usadas = fotos.filter((x) => x.usar !== false).length;
  const aviso = !datos.sitio_web ? f.sinSitio : datos.estado === "sin_leer" ? f.sinLeer : !fotos.length ? f.vacio : null;

  const efectivos = logosEfectivos({ ...datos.marca, logo_fondo_claro: marca.logo_fondo_claro, logo_fondo_oscuro: marca.logo_fondo_oscuro });
  // La vista imita a la landing: blanco→negro sobre claro; oscuro→blanco, o placa clara si es de color, sobre oscuro.
  const ajuste = (u: string, lado: "fondo_claro" | "fondo_oscuro") => {
    const tipo = tipoDe(u, datos.marca);
    if (lado === "fondo_claro") return tipo === "blanco" && "brightness-0";
    return tipo === "oscuro" ? "brightness-0 invert" : tipo === "color" && "rounded bg-white p-1";
  };

  return (
    <div className="space-y-3">
      <p className="text-xs text-slate-400">{f.ayuda}</p>
      {aviso && <p className="rounded-lg border border-borde bg-panel/60 p-2.5 text-xs text-slate-300">{aviso}</p>}

      <div className="space-y-3 rounded-xl border border-borde bg-panel/60 p-3">
        <label className="block text-xs text-slate-300">
          {f.marca.whatsapp}
          <input
            value={marca.whatsapp}
            inputMode="tel"
            maxLength={20}
            onChange={(e) => elegir({ whatsapp: e.target.value })}
            placeholder={f.marca.whatsappAuto}
            className="mt-1 w-full rounded-lg border border-borde bg-black/30 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none sm:max-w-xs"
          />
        </label>
        {datos.marca.whatsapps_sitio.length > 0 && (
          <p className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            {f.marca.enElSitio}
            {datos.marca.whatsapps_sitio.map((n) => (
              <button key={n} type="button" onClick={() => elegir({ whatsapp: n })} className="rounded-full border border-borde px-2 py-0.5 text-cyan-300 hover:border-cyan-400">+{n}</button>
            ))}
          </p>
        )}
        {esMovil(marca.whatsapp) === false && <p className="text-xs text-amber-300">{f.marca.noEsMovil}</p>}
        <label className="flex items-center gap-2 text-xs text-slate-200">
          <input type="checkbox" checked={marca.cabecera_oscura} onChange={(e) => elegir({ cabecera_oscura: e.target.checked })} className="size-4 accent-emerald-500" />
          {f.marca.cabeceraOscura}
        </label>
        {efectivos.claro_en_negro && <p className="text-xs text-slate-400">{f.marca.blancoEnNegro}</p>}
        {efectivos.oscuro_en_blanco && <p className="text-xs text-slate-400">{f.marca.oscuroEnBlanco}</p>}
        {efectivos.oscuro_con_placa && <p className="text-xs text-slate-400">{f.marca.colorConPlaca}</p>}
        <div className="grid gap-3 sm:grid-cols-2">
          {([["logo_fondo_claro", "fondo_claro", f.marca.logoClaro, "bg-white"], ["logo_fondo_oscuro", "fondo_oscuro", f.marca.logoOscuro, "bg-slate-900"]] as const).map(([campo, lado, etiqueta, fondo]) => (
            <div key={campo} className="space-y-1.5">
              <label className="block text-xs text-slate-300">
                {etiqueta}
                <input
                  value={marca[campo]}
                  maxLength={500}
                  onChange={(e) => elegir({ [campo]: e.target.value })}
                  placeholder={f.marca.sinLogo}
                  className="mt-1 w-full rounded-lg border border-borde bg-black/30 px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                />
              </label>
              <div className={cx("flex h-16 items-center justify-center gap-2 rounded-lg border border-borde p-2", fondo)}>
                {/^https?:\/\//i.test(efectivos[lado] ?? "") && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={efectivos[lado]!} alt={etiqueta} referrerPolicy="no-referrer" className={cx("max-h-full max-w-full object-contain", ajuste(efectivos[lado]!, lado))} />
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {datos.marca.logos.map((l) => (
                  <button key={l.url} type="button" onClick={() => elegir({ [campo]: l.url })} title={l.url.split("/").pop()} aria-pressed={marca[campo] === l.url} className={cx("flex h-9 items-center gap-1 rounded border-2 p-1", fondo, marca[campo] === l.url ? "border-emerald-500 ring-2 ring-emerald-500/50" : "border-transparent opacity-70 hover:opacity-100")}>
                    {marca[campo] === l.url && <Check className="size-4 shrink-0 text-emerald-500" />}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={l.url} alt={l.alt || f.marca.sinLogo} referrerPolicy="no-referrer" className={cx("h-full max-w-[6rem] object-contain", ajuste(l.url, lado))} />
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {fotos.length > 0 && (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {fotos.map((x, i) => (
            <li key={x.url} className={cx("overflow-hidden rounded-xl border bg-panel/60", x.usar === false ? "border-borde opacity-60" : "border-emerald-500/30")}>
              <div className="relative aspect-[4/3] bg-black/40">
                {rotas.has(x.url) ? (
                  <div className="grid h-full place-items-center text-slate-500"><ImageOff className="size-6" /></div>
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={x.url} alt={x.descripcion || x.alt} loading="lazy" referrerPolicy="no-referrer" className="size-full object-cover" onError={() => setRotas((s) => new Set(s).add(x.url))} />
                )}
                <span className="absolute left-1.5 top-1.5 rounded-full bg-black/70 px-2 py-0.5 text-[10px] text-slate-200">{f.origen[x.origen ?? "manual"]}</span>
              </div>
              <div className="space-y-2 p-2.5">
                <label className="flex items-center gap-2 text-xs text-slate-200">
                  <input type="checkbox" checked={x.usar !== false} onChange={(e) => editar(i, { usar: e.target.checked ? undefined : false })} className="size-4 accent-emerald-500" />
                  {f.usar}
                </label>
                <input
                  value={x.descripcion ?? ""}
                  maxLength={200}
                  onChange={(e) => editar(i, { descripcion: e.target.value })}
                  placeholder={x.alt || x.seccion || f.queMuestra}
                  aria-label={f.queMuestra}
                  className="w-full rounded-lg border border-borde bg-black/30 px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                />
                {x.origen === "manual" && (
                  <button type="button" onClick={() => { setFotos((l) => l.filter((_, j) => j !== i)); setSucio(true); setGuardadoOk(false); }} className="flex items-center gap-1 text-xs text-red-300 hover:underline">
                    <Trash2 className="size-3.5" /> {f.quitar}
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-start gap-2">
        <div className="min-w-[14rem] flex-1">
          <input
            value={url}
            onChange={(e) => { setUrl(e.target.value); setErrorUrl(false); }}
            onKeyDown={(e) => e.key === "Enter" && agregar()}
            placeholder={f.agregarUrl}
            aria-label={f.agregarUrl}
            className="w-full rounded-lg border border-borde bg-black/30 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
          />
          {errorUrl && <p className="mt-1 text-xs text-red-300">{f.urlInvalida}</p>}
        </div>
        <button type="button" onClick={agregar} className={BOTON_NEON}><Plus className="size-4" /> {f.agregar}</button>
        <button type="button" onClick={releer} disabled={leyendo || !datos.sitio_web} className={BOTON_NEON}>
          {leyendo ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />} {leyendo ? f.leyendo : f.releer}
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={guardar} disabled={!sucio || guardando} className={BOTON_PRIMARIO}>
          {guardando ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />} {f.guardar}
        </button>
        {sucio ? <span className="text-xs text-amber-300">{f.sinGuardar}</span> : guardadoOk ? <span className="text-xs text-emerald-300">{f.guardado}</span> : null}
        {fotos.length > 0 && <span className="text-xs text-slate-400">{f.seleccionadas(usadas, fotos.length)}</span>}
      </div>
      <p className="text-[11px] text-slate-500">{f.derechos}</p>
    </div>
  );
}
