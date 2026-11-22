"use client";

import { Coins, Flame, Lightbulb, MapPin, Radar, Swords, Target, UserRound } from "lucide-react";
import { useT } from "@/lib/i18n/idioma";
import type { Research } from "@/lib/tipos";
import { Etiqueta, Lista, Panel, Parrafo, Vacio } from "../ui";

export default function VisorInvestigador({ datos }: { datos: Research }) {
  const t = useT().investigador;
  const ci = datos.cliente_ideal ?? {};
  const moneda = ci.moneda;

  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <Panel titulo={t.resumen} icono={<Radar className="size-4" />} className="lg:col-span-2">
        <Parrafo className="text-base">{datos.resumen_mercado}</Parrafo>
        {datos.oferta_sugerida && (
          <div className="mt-5 rounded-xl border border-fuchsia-500/30 bg-fuchsia-500/5 p-4">
            <p className="mb-1.5 flex items-center gap-2 text-xs font-semibold tracking-wide text-fuchsia-300 uppercase">
              <Lightbulb className="size-3.5" /> {t.oferta}
            </p>
            <Parrafo>{datos.oferta_sugerida}</Parrafo>
          </div>
        )}
      </Panel>

      <Panel titulo={t.icp} icono={<Target className="size-4" />}>
        <dl className="space-y-3 text-sm">
          {[
            { icono: <Target className="size-3.5" />, k: t.negocio, v: ci.tipo_negocio },
            { icono: <MapPin className="size-3.5" />, k: t.ubicacion, v: ci.ubicacion_o_alcance },
            { icono: <UserRound className="size-3.5" />, k: t.decide, v: ci.tomador_decision },
            { icono: <Radar className="size-3.5" />, k: t.tamano, v: ci.tamano_estimado },
            {
              icono: <Coins className="size-3.5" />,
              k: t.moneda,
              v: moneda ? `${moneda.codigo_iso ?? ""} ${moneda.simbolo ? `(${moneda.simbolo})` : ""} ${moneda.nota ?? ""}`.trim() : undefined,
            },
          ]
            .filter((x) => x.v)
            .map((x) => (
              <div key={x.k}>
                <dt className="mb-0.5 flex items-center gap-1.5 text-xs text-purple-300">{x.icono}{x.k}</dt>
                <dd className="leading-relaxed text-slate-300">{x.v}</dd>
              </div>
            ))}
        </dl>
      </Panel>

      <div className="grid gap-4 md:grid-cols-3 lg:col-span-3">
        {(datos.dolores_principales ?? []).map((d, i) => (
          <Panel key={i} titulo={t.dolor(i + 1)} icono={<Flame className="size-4 text-orange-400" />}>
            <h4 className="mb-3 font-semibold text-white">{d.dolor}</h4>
            <p className="mb-1 text-xs font-medium text-rose-300">{t.impacto}</p>
            <Parrafo className="mb-3">{d.impacto_economico}</Parrafo>
            <p className="mb-1 text-xs font-medium text-emerald-300">{t.angulo}</p>
            <Parrafo>{d.angulo_venta}</Parrafo>
          </Panel>
        ))}
      </div>

      <Panel titulo={t.competidores} icono={<Swords className="size-4" />} className="lg:col-span-2">
        {datos.competidores_analizados?.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-purple-300 uppercase">
                <tr className="border-b border-borde">
                  <th className="py-2 pr-4 font-medium">{t.competidor}</th>
                  <th className="py-2 pr-4 font-medium">{t.fortaleza}</th>
                  <th className="py-2 font-medium">{t.brecha}</th>
                </tr>
              </thead>
              <tbody>
                {datos.competidores_analizados.map((c, i) => (
                  <tr key={i} className="border-b border-borde/50 align-top">
                    <td className="py-3 pr-4 font-medium text-white">{c.nombre}</td>
                    <td className="py-3 pr-4 text-slate-300">{c.fortaleza}</td>
                    <td className="py-3 text-emerald-200/90">{c.debilidad_o_brecha}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Vacio>{t.sinCompetidores}</Vacio>
        )}
      </Panel>

      <Panel titulo={t.busqueda} icono={<Radar className="size-4" />}>
        {ci.busqueda ? (
          <div className="space-y-4">
            {[
              { k: "Google Maps", v: ci.busqueda.google_maps },
              { k: t.zonas, v: ci.busqueda.zonas },
              { k: t.cargos, v: ci.busqueda.linkedin_cargos },
            ].map((g) =>
              g.v?.length ? (
                <div key={g.k}>
                  <p className="mb-1.5 text-xs text-purple-300">{g.k}</p>
                  <div className="flex flex-wrap gap-1.5">{g.v.map((t) => <Etiqueta key={t}>{t}</Etiqueta>)}</div>
                </div>
              ) : null,
            )}
          </div>
        ) : ci.palabras_clave_busqueda?.length ? (
          <div>
            <p className="mb-1.5 text-xs text-purple-300">{t.palabrasAnterior}</p>
            <div className="flex flex-wrap gap-1.5">
              {ci.palabras_clave_busqueda.map((t) => <Etiqueta key={t} tono="gris">{t}</Etiqueta>)}
            </div>
          </div>
        ) : (
          <Vacio>{t.sinTerminos}</Vacio>
        )}
        {ci.senales_de_compra?.length ? (
          <div className="mt-4">
            <p className="mb-2 text-xs text-purple-300">{t.senales}</p>
            <Lista items={ci.senales_de_compra} marcador="✓" />
          </div>
        ) : null}
      </Panel>
    </div>
  );
}
