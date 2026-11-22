"use client";

import { Ban, CalendarRange, ChevronDown, Footprints, Gauge, Lock, Package, ShieldCheck, Stethoscope, Wallet } from "lucide-react";
import { useState } from "react";
import type { Propuesta } from "@/lib/tipos";
import { cx, Etiqueta, Lista, Panel, Parrafo, Vacio } from "../ui";

export default function VisorComercial({ datos }: { datos: Propuesta }) {
  const [objecionAbierta, setObjecionAbierta] = useState<number | null>(0);
  const sol = datos.solucion_propuesta;
  const piloto = datos.estructura_piloto;
  const inv = datos.inversion_y_precios;
  const op1 = inv?.opcion_1_piloto;

  return (
    <div className="space-y-5">
      {/* Portada ejecutiva */}
      <div className="rounded-2xl border border-purple-500/40 bg-gradient-to-br from-purple-950/80 via-panel to-fuchsia-950/40 p-7">
        <div className="mb-3 flex flex-wrap gap-2">
          {sol?.nombre_sistema && <Etiqueta>{sol.nombre_sistema}</Etiqueta>}
          {piloto?.duracion && <Etiqueta tono="verde">Piloto: {piloto.duracion.split(/[(.]/)[0].trim()}</Etiqueta>}
          {inv?.moneda && <Etiqueta tono="gris">{inv.moneda}</Etiqueta>}
        </div>
        <h3 className="text-2xl leading-snug font-bold text-white">{datos.titulo_propuesta}</h3>
        <div className="mt-5 flex gap-3 rounded-xl bg-black/30 p-4">
          <Stethoscope className="mt-0.5 size-5 shrink-0 text-fuchsia-400" />
          <Parrafo>{datos.diagnostico_situacion_actual}</Parrafo>
        </div>
      </div>

      {/* Entregables */}
      <div className="grid gap-4 md:grid-cols-3">
        {(sol?.entregables_clave ?? []).map((e, i) => (
          <Panel key={i} titulo={`Módulo ${i + 1}`} icono={<Package className="size-4" />}>
            <h4 className="mb-3 font-semibold text-white">{e.modulo}</h4>
            <Parrafo className="mb-3">{e.que_incluye}</Parrafo>
            <p className="mb-1 text-xs font-medium text-emerald-300">Impacto esperado</p>
            <Parrafo>{e.impacto_esperado}</Parrafo>
          </Panel>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Fases del piloto */}
        <Panel titulo="Fases del piloto" icono={<CalendarRange className="size-4" />}>
          {piloto?.duracion && <Parrafo className="mb-4 text-slate-400">{piloto.duracion}</Parrafo>}
          <ol className="relative space-y-4 border-l border-purple-500/40 pl-5">
            {(piloto?.fases_implementacion ?? []).map((f, i) => (
              <li key={i}>
                <span className="absolute -left-[5px] mt-1.5 size-2.5 rounded-full bg-fuchsia-500 shadow shadow-fuchsia-500" />
                <p className="text-xs font-semibold text-fuchsia-300">{f.semana}</p>
                <p className="text-sm text-slate-300">{f.hito}</p>
              </li>
            ))}
          </ol>
          {piloto?.kpis_exito?.length ? (
            <div className="mt-5">
              <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-purple-300 uppercase">
                <Gauge className="size-3.5" /> KPIs de éxito
              </p>
              <Lista items={piloto.kpis_exito} marcador="◆" />
            </div>
          ) : null}
        </Panel>

        {/* Inversión */}
        <Panel titulo={`Inversión y ROI${inv?.moneda ? ` · ${inv.moneda}` : ""}`} icono={<Wallet className="size-4" />}>
          {op1 ? (
            <table className="w-full text-sm">
              <tbody>
                {[
                  { k: op1.nombre ?? "Piloto", v: null, cabecera: true },
                  { k: "Setup inicial", v: op1.setup_inicial },
                  { k: "Mensualidad / variable", v: op1.mensualidad_o_variable },
                  { k: "Justificación ROI", v: op1.justificacion_roi },
                ].map((f, i) =>
                  f.cabecera ? (
                    <tr key={i}>
                      <td colSpan={2} className="pb-2 font-semibold text-white">{f.k}</td>
                    </tr>
                  ) : f.v ? (
                    <tr key={i} className="border-t border-borde/60 align-top">
                      <td className="w-40 py-3 pr-4 text-xs font-medium text-purple-300">{f.k}</td>
                      <td className="py-3 whitespace-pre-line text-slate-300">{f.v}</td>
                    </tr>
                  ) : null,
                )}
              </tbody>
            </table>
          ) : (
            <Vacio>Sin precios</Vacio>
          )}
          {inv?.opcion_2_escala && (
            <div className="mt-4 rounded-xl border border-borde bg-black/30 p-4">
              <p className="mb-1 text-sm font-semibold text-white">{inv.opcion_2_escala.nombre}</p>
              <Parrafo>{inv.opcion_2_escala.condiciones}</Parrafo>
            </div>
          )}
          {inv?.garantia_o_reversion_riesgo && (
            <div className="mt-4 flex gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4">
              <ShieldCheck className="mt-0.5 size-5 shrink-0 text-emerald-400" />
              <Parrafo>{inv.garantia_o_reversion_riesgo}</Parrafo>
            </div>
          )}
        </Panel>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Objeciones */}
        <Panel titulo="Manejo de objeciones" icono={<ShieldCheck className="size-4" />}>
          <div className="space-y-2">
            {(datos.manejo_objeciones ?? []).map((o, i) => (
              <div key={i} className="overflow-hidden rounded-xl border border-borde">
                <button
                  type="button"
                  onClick={() => setObjecionAbierta(objecionAbierta === i ? null : i)}
                  className="flex w-full items-center justify-between gap-3 bg-black/30 px-4 py-3 text-left text-sm text-white hover:bg-white/5"
                >
                  <span>“{o.objecion}”</span>
                  <ChevronDown className={cx("size-4 shrink-0 text-purple-400 transition", objecionAbierta === i && "rotate-180")} />
                </button>
                {objecionAbierta === i && (
                  <div className="border-t border-borde px-4 py-3">
                    <Parrafo>{o.respuesta_comercial}</Parrafo>
                  </div>
                )}
              </div>
            ))}
          </div>
        </Panel>

        <div className="space-y-5">
          <Panel titulo="Próximos pasos" icono={<Footprints className="size-4" />}>
            <ol className="space-y-2.5">
              {(datos.proximos_pasos ?? []).map((p, i) => (
                <li key={i} className="flex gap-3 text-sm text-slate-300">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-purple-600 text-xs font-bold text-white">{i + 1}</span>
                  <span className="pt-0.5">{p.replace(/^Paso \d+:\s*/i, "")}</span>
                </li>
              ))}
            </ol>
          </Panel>
          {sol?.lo_que_no_incluye?.length ? (
            <Panel titulo="Lo que no incluye" icono={<Ban className="size-4" />}>
              <Lista items={sol.lo_que_no_incluye} marcador="—" />
            </Panel>
          ) : null}
        </div>
      </div>

      {datos.notas_internas?.length ? (
        <section className="rounded-2xl border border-amber-500/40 bg-amber-500/5 p-5">
          <h3 className="mb-1 flex items-center gap-2 text-sm font-semibold tracking-wide text-amber-300 uppercase">
            <Lock className="size-4" /> Notas internas · solo equipo de ventas
          </h3>
          <p className="mb-4 text-xs text-amber-200/70">No se envían al cliente: supuestos, cifras estimadas y datos a confirmar antes de presentar la propuesta.</p>
          <Lista items={datos.notas_internas} marcador="!" />
        </section>
      ) : null}
    </div>
  );
}
