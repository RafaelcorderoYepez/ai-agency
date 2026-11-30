"use client";

import { AlertTriangle, Briefcase, Loader2 } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { PLAN_IDS, PLANES, precioEn, hablahoraDisponibleEn, esPlanId, type PlanId } from "@/lib/hablahora/planes";
import {
  CONDICIONES_PREDEFINIDAS,
  hitosDesdeCondiciones,
  LIMITES_CONTRATO,
  type BorradorContrato,
  type OpcionMonto,
} from "@/lib/clientes/tipos";
import { importe } from "@/lib/diagnostico/precios";
import { useT } from "@/lib/i18n/idioma";
import { BOTON_PRIMARIO, INPUT_NEON } from "../diagnostico/estilosConsultor";
import { cx } from "../ui";

const OTRAS = "otras";
const FOCALIZABLES = "button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href]";

/** Importe con moneda; si la moneda aún no es válida, solo el número (importe() espera un código de 3 letras). */
const formato = (valor: number, moneda: string | null) => (moneda && /^[A-Z]{3}$/.test(moneda) ? importe(valor, moneda) : valor.toLocaleString("es"));

/**
 * Diálogo de contrato al convertir un lead ganado en cliente: carga el borrador (monto, condiciones,
 * alcance y de dónde salió cada dato) y deja ajustarlo antes de crear el cliente.
 */
export default function ModalCliente({ leadId, nombre, onCerrar, onCreado, onSesionCaducada }: {
  leadId: string;
  nombre: string;
  onCerrar: () => void;
  onCreado: (clienteId: string) => void;
  onSesionCaducada?: () => void;
}) {
  const t = useT();
  const k = t.clientes.convContrato;
  const titulo = useId();
  const raiz = useRef<HTMLDivElement>(null);
  const [borrador, setBorrador] = useState<BorradorContrato | null>(null);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  // Los callbacks cambian en cada render del padre; se guardan en una ref para no relanzar la carga.
  const cb = useRef({ onCreado, onSesionCaducada });
  useEffect(() => {
    cb.current = { onCreado, onSesionCaducada };
  });

  // Foco: entra al diálogo y, al cerrarse, vuelve al elemento que lo abrió.
  useEffect(() => {
    const previo = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    raiz.current?.focus();
    return () => previo?.focus();
  }, []);

  useEffect(() => {
    const ctl = new AbortController();
    fetch(`/api/clientes/borrador?lead=${encodeURIComponent(leadId)}`, { cache: "no-store", signal: ctl.signal })
      .then(async (res) => {
        if (res.status === 401) return cb.current.onSesionCaducada?.();
        const j = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(j.error ?? `Error ${res.status}`);
        const b = j.borrador as BorradorContrato;
        if (b.ya_es_cliente) return cb.current.onCreado(b.ya_es_cliente);
        setBorrador(b);
      })
      .catch((e: Error) => {
        if (e.name !== "AbortError") setErrorCarga(e.message);
      });
    return () => ctl.abort();
  }, [leadId]);

  const alTeclado = (e: React.KeyboardEvent<HTMLDivElement>) => {
    // Se detiene aquí para que Esc no cierre también la ficha del lead que hay detrás.
    if (e.key === "Escape") {
      e.stopPropagation();
      if (!guardando) onCerrar();
    } else if (e.key === "Tab" && raiz.current) {
      // Trampa de foco: Tab no sale del diálogo.
      const items = Array.from(raiz.current.querySelectorAll<HTMLElement>(FOCALIZABLES));
      if (!items.length) return;
      const primero = items[0];
      const ultimo = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === primero || document.activeElement === raiz.current)) {
        e.preventDefault();
        ultimo.focus();
      } else if (!e.shiftKey && document.activeElement === ultimo) {
        e.preventDefault();
        primero.focus();
      }
    }
  };

  return (
    <div className="fixed inset-0 z-[70] grid place-items-center bg-black/70 p-4 backdrop-blur-sm" onClick={(e) => { e.stopPropagation(); if (!guardando) onCerrar(); }}>
      <div
        ref={raiz}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titulo}
        aria-busy={!borrador && !errorCarga}
        tabIndex={-1}
        onKeyDown={alTeclado}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[calc(100vh-2rem)] w-full max-w-xl overflow-y-auto rounded-2xl border border-emerald-500/40 bg-panel p-6 shadow-2xl shadow-cyan-950/60 outline-none"
      >
        <h2 id={titulo} className="flex items-center gap-2 text-lg font-semibold text-white">
          <Briefcase className="size-5 shrink-0 text-cyan-400" aria-hidden="true" />
          <span className="min-w-0 break-words">{k.titulo(nombre)}</span>
        </h2>

        {errorCarga ? (
          <div className="mt-4 space-y-4">
            <p role="alert" className="rounded-lg bg-rose-500/10 px-3 py-2 text-sm break-words text-rose-300">{errorCarga}</p>
            <div className="flex justify-end">
              <button type="button" onClick={onCerrar} className="rounded-xl px-4 py-2 text-sm text-slate-300 hover:text-white">{t.comun.cerrar}</button>
            </div>
          </div>
        ) : !borrador ? (
          <div role="status" className="flex items-center justify-center gap-2 py-12 text-sm text-emerald-300">
            <Loader2 className="size-5 animate-spin" aria-hidden="true" /> {k.cargando}
          </div>
        ) : (
          <Formulario
            borrador={borrador}
            onCerrar={onCerrar}
            onGuardando={setGuardando}
            onCreado={onCreado}
            onSesionCaducada={onSesionCaducada}
          />
        )}
      </div>
    </div>
  );
}

function Origen({ texto }: { texto: string }) {
  return <span className="mt-1 inline-block rounded-full border border-borde bg-black/30 px-2 py-0.5 text-[11px] text-slate-400">{texto}</span>;
}

function Formulario({ borrador, onCerrar, onGuardando, onCreado, onSesionCaducada }: {
  borrador: BorradorContrato;
  onCerrar: () => void;
  onGuardando: (v: boolean) => void;
  onCreado: (id: string) => void;
  onSesionCaducada?: () => void;
}) {
  const t = useT();
  const k = t.clientes.convContrato;
  const predefinida = CONDICIONES_PREDEFINIDAS.find((p) => p === borrador.condiciones_pago);
  const [monto, setMonto] = useState(borrador.monto_total != null ? String(borrador.monto_total) : "");
  const [moneda, setMoneda] = useState(borrador.moneda ?? "");
  const [alcance, setAlcance] = useState(borrador.alcance ?? "");
  const [fecha, setFecha] = useState(borrador.fecha_inicio);
  const [sel, setSel] = useState<string>(predefinida ?? OTRAS);
  const [libres, setLibres] = useState(predefinida ? "" : borrador.condiciones_pago);
  const [plan, setPlan] = useState<PlanId | "">(borrador.plan_hablahora ?? "");
  const [cuota, setCuota] = useState(borrador.cuota_mensual != null ? String(borrador.cuota_mensual) : "");
  const [inicioCuota, setInicioCuota] = useState("");
  // La cuota que ya trae el diagnóstico (o que el consultor escribe) no se pisa al cambiar de plan o de moneda.
  const cuotaProtegida = useRef(borrador.fuente_cuota === "diagnostico");
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const primero = useRef<HTMLInputElement>(null);

  useEffect(() => {
    primero.current?.focus();
  }, []);

  const condiciones = (sel === OTRAS ? libres : sel).trim();
  const montoNum = monto.trim() === "" ? null : Number(monto);
  const hitos = montoNum && montoNum > 0 ? hitosDesdeCondiciones(condiciones, montoNum) : [];
  // La vista previa cae a un único "100%" cuando los porcentajes no cuadran; se avisa si el texto sí los traía.
  const noSuma100 = hitos.length === 1 && hitos[0].concepto === "100%" && /%/.test(condiciones) && !/^100\s*%\.?$/.test(condiciones);
  const avisos = [
    montoNum == null || !(montoNum > 0) ? k.avisoSinMonto : null,
    noSuma100 ? k.avisoNoSuma : null,
    montoNum && montoNum > 0 && !moneda ? k.avisoSinMoneda : null,
  ].filter((a): a is string => !!a);

  const proponerCuota = (p: PlanId | "", m: string) => {
    if (!p || cuotaProtegida.current) return;
    const precio = precioEn(p, m);
    if (precio) setCuota(String(precio.cuota));
  };
  const cambiarPlan = (v: string) => {
    const p = esPlanId(v) ? v : "";
    setPlan(p);
    proponerCuota(p, moneda);
  };
  const cambiarMoneda = (m: string) => {
    setMoneda(m);
    proponerCuota(plan, m);
  };
  const cuotaNum = cuota.trim() === "" ? null : Number(cuota);
  const cuotaValida = cuotaNum != null && Number.isFinite(cuotaNum) && cuotaNum > 0;
  const sinCatalogo = !!plan && !hablahoraDisponibleEn(moneda);

  const usarCifra = (o: OpcionMonto) => {
    setMonto(String(o.monto));
    if (o.moneda) cambiarMoneda(o.moneda);
  };

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnviando(true);
    onGuardando(true);
    setError(null);
    try {
      // Solo se envía lo que tiene valor: lo vacío lo resuelve el servidor como hasta ahora.
      const cuerpo = {
        lead_id: borrador.lead_id,
        monto_total: montoNum,
        ...(moneda && { moneda }),
        ...(condiciones && { condiciones_pago: condiciones }),
        ...(alcance.trim() && { alcance: alcance.trim() }),
        ...(fecha && { fecha_inicio: fecha }),
        ...(plan && { plan_hablahora: plan }),
        ...(cuotaValida && { cuota_mensual: cuotaNum }),
        ...(inicioCuota && { inicio_cuota: inicioCuota }),
      };
      const res = await fetch("/api/clientes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) });
      if (res.status === 401) return onSesionCaducada?.();
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error ?? `Error ${res.status}`);
      onCreado(j.id);
    } catch (err) {
      setError((err as Error).message);
      setEnviando(false);
      onGuardando(false);
    }
  };

  const etiqueta = "mb-1 block text-xs text-slate-400";

  return (
    <form onSubmit={enviar} className="mt-4 space-y-4">
      <p className="text-sm text-slate-400">{k.intro}</p>

      {borrador.alternativas.length > 0 && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-200">
          <p className="flex items-center gap-2 font-medium">
            <AlertTriangle className="size-4 shrink-0" aria-hidden="true" /> {k.alternativas}
          </p>
          <ul className="mt-2 space-y-1.5">
            {borrador.alternativas.map((o) => (
              <li key={`${o.fuente}-${o.monto}-${o.moneda}`} className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  {k.fuenteCorta[o.fuente]}: {formato(o.monto, o.moneda)}
                </span>
                <button type="button" onClick={() => usarCifra(o)} className="rounded-lg border border-amber-500/40 px-2.5 py-1 text-xs text-amber-100 hover:bg-amber-500/20">
                  {k.usarCifra}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-[1fr_7rem]">
        <div>
          <label htmlFor="cc-monto" className={etiqueta}>{k.monto}</label>
          <input
            ref={primero}
            id="cc-monto"
            type="number"
            inputMode="decimal"
            min={0}
            max={LIMITES_CONTRATO.montoMax}
            step="any"
            value={monto}
            onChange={(e) => setMonto(e.target.value)}
            className={INPUT_NEON}
          />
          {borrador.fuente_monto && <Origen texto={k.fuenteMonto[borrador.fuente_monto]} />}
        </div>
        <div>
          <label htmlFor="cc-moneda" className={etiqueta}>{k.moneda}</label>
          <input
            id="cc-moneda"
            value={moneda}
            maxLength={3}
            autoCapitalize="characters"
            onChange={(e) => cambiarMoneda(e.target.value.toUpperCase().replace(/[^A-Z]/g, ""))}
            className={cx(INPUT_NEON, "uppercase")}
          />
        </div>
      </div>

      <div>
        <label htmlFor="cc-alcance" className={etiqueta}>{k.alcance}</label>
        <textarea id="cc-alcance" rows={4} maxLength={LIMITES_CONTRATO.alcance} value={alcance} onChange={(e) => setAlcance(e.target.value)} className={INPUT_NEON} />
        {borrador.fuente_alcance && <Origen texto={k.fuenteAlcance[borrador.fuente_alcance]} />}
      </div>

      <div className="grid gap-3 sm:grid-cols-[1fr_11rem]">
        <div>
          <label htmlFor="cc-cond" className={etiqueta}>{k.condiciones}</label>
          <select id="cc-cond" value={sel} onChange={(e) => setSel(e.target.value)} className={cx(INPUT_NEON, "bg-panel")}>
            {CONDICIONES_PREDEFINIDAS.map((p) => (
              <option key={p} value={p} className="bg-panel">{p}</option>
            ))}
            <option value={OTRAS} className="bg-panel">{k.otras}</option>
          </select>
          <Origen texto={k.fuenteCondiciones[borrador.fuente_condiciones]} />
        </div>
        <div>
          <label htmlFor="cc-fecha" className={etiqueta}>{k.fechaInicio}</label>
          <input id="cc-fecha" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} className={INPUT_NEON} />
        </div>
      </div>
      {sel === OTRAS && (
        <div>
          <label htmlFor="cc-libres" className={etiqueta}>{k.condicionesLibres}</label>
          <input id="cc-libres" maxLength={LIMITES_CONTRATO.condiciones} value={libres} onChange={(e) => setLibres(e.target.value)} className={INPUT_NEON} />
        </div>
      )}

      <section aria-labelledby="cc-susc" className="space-y-3 rounded-xl border border-borde bg-black/20 p-3">
        <h3 id="cc-susc" className="text-xs font-medium text-emerald-300">{k.suscripcion}</h3>
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="cc-plan" className={etiqueta}>{k.plan}</label>
            <select id="cc-plan" value={plan} onChange={(e) => cambiarPlan(e.target.value)} className={cx(INPUT_NEON, "bg-panel")}>
              <option value="" className="bg-panel">{k.sinPlan}</option>
              {PLAN_IDS.map((id) => (
                <option key={id} value={id} className="bg-panel">{PLANES[id].nombre}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="cc-cuota" className={etiqueta}>{k.cuota}</label>
            <input
              id="cc-cuota"
              type="number"
              inputMode="decimal"
              min={0}
              max={LIMITES_CONTRATO.montoMax}
              step="any"
              value={cuota}
              onChange={(e) => {
                cuotaProtegida.current = true;
                setCuota(e.target.value);
              }}
              className={INPUT_NEON}
            />
            {borrador.fuente_cuota && cuota === String(borrador.cuota_mensual ?? "") && <Origen texto={k.fuenteCuota[borrador.fuente_cuota]} />}
          </div>
          <div>
            <label htmlFor="cc-inicio-cuota" className={etiqueta}>{k.inicioCuota}</label>
            <input id="cc-inicio-cuota" type="date" value={inicioCuota} onChange={(e) => setInicioCuota(e.target.value)} aria-describedby="cc-inicio-ayuda" className={cx(INPUT_NEON, "[color-scheme:dark]")} />
          </div>
        </div>
        <p id="cc-inicio-ayuda" className="text-xs text-slate-500">{k.inicioCuotaAyuda}</p>
        {sinCatalogo && (
          <p className="flex items-start gap-1.5 text-xs text-amber-300">
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" /> {k.sinCatalogo(moneda)}
          </p>
        )}
      </section>

      <section aria-labelledby="cc-hitos" className="rounded-xl border border-borde bg-black/20 p-3">
        <h3 id="cc-hitos" className="mb-2 text-xs font-medium text-emerald-300">{k.vistaPrevia}</h3>
        {hitos.length > 0 && (
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-slate-500">
              <tr>
                <th className="py-1 font-medium">{k.colConcepto}</th>
                <th className="py-1 text-right font-medium">{k.colMonto}</th>
              </tr>
            </thead>
            <tbody>
              {hitos.map((h, i) => (
                <tr key={i} className="border-t border-borde/50 text-slate-200">
                  <td className="py-1.5 pr-3">{h.concepto}</td>
                  <td className="py-1.5 text-right tabular-nums">{formato(h.monto, moneda)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {cuotaValida && (
          <p className="mt-2 border-t border-borde/50 pt-2 text-sm text-slate-200">
            {k.cuotaResumen(formato(cuotaNum, moneda), inicioCuota || null)}
          </p>
        )}
        {avisos.map((a) => (
          <p key={a} className="mt-1 flex items-start gap-1.5 text-xs text-amber-300">
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" /> {a}
          </p>
        ))}
      </section>

      {error && <p role="alert" className="rounded-lg bg-rose-500/10 px-3 py-2 text-sm break-words text-rose-300">{error}</p>}

      <div className="flex justify-end gap-3 pt-1">
        <button type="button" onClick={onCerrar} disabled={enviando} className="rounded-xl px-4 py-2 text-sm text-slate-400 hover:text-white disabled:opacity-50">
          {t.comun.cancelar}
        </button>
        <button type="submit" disabled={enviando} className={BOTON_PRIMARIO}>
          {enviando ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Briefcase className="size-4" aria-hidden="true" />} {k.crear}
        </button>
      </div>
    </form>
  );
}
