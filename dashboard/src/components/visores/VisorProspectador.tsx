"use client";

import { ArrowDownWideNarrow, ChevronDown, ExternalLink, Globe, MessageCircle, Phone, Search, Star, Users } from "lucide-react";
import { Fragment, useMemo, useState } from "react";
import { limpiarNombre } from "@/lib/crm/contacto";
import { useT } from "@/lib/i18n/idioma";
import type { Lead, Leads } from "@/lib/tipos";
import { BotonCopiar, cx, Etiqueta, Panel, Vacio } from "../ui";

/** wa.me necesita solo dígitos con código de país. Los teléfonos de Google Places vienen en formato internacional (+56 9 …). */
function enlaceWhatsApp(lead: Lead): string | null {
  const tel = lead.telefono ?? "";
  const digitos = tel.replace(/\D/g, "");
  if (digitos.length < 8) return null;
  const texto = lead.gancho_personalizado ? `?text=${encodeURIComponent(lead.gancho_personalizado)}` : "";
  return `https://wa.me/${digitos}${texto}`;
}

function colorScore(s: number) {
  if (s >= 80) return "from-emerald-400 to-teal-400 text-malla-tinta";
  if (s >= 65) return "from-emerald-500 to-cyan-500 text-malla-tinta";
  return "from-slate-600 to-slate-500 text-slate-100";
}

const dominio = (url: string) => url.replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/$/, "");

export default function VisorProspectador({ datos }: { datos: Leads }) {
  const t = useT().prospectador;
  const [filtro, setFiltro] = useState("");
  const [minimo, setMinimo] = useState(0);
  const [abierto, setAbierto] = useState<number | null>(null);

  const leads = useMemo(() => {
    const q = filtro.trim().toLowerCase();
    return [...(datos.leads_calificados ?? [])]
      .sort((a, b) => (b.score_calificacion ?? 0) - (a.score_calificacion ?? 0))
      .filter((l) => (l.score_calificacion ?? 0) >= minimo)
      .filter((l) => !q || `${l.nombre_negocio} ${l.direccion_zona}`.toLowerCase().includes(q));
  }, [datos.leads_calificados, filtro, minimo]);

  const pb = datos.parametros_busqueda;
  const total = datos.leads_calificados?.length ?? 0;

  return (
    <div className="space-y-5">
      <div className="grid gap-4 md:grid-cols-4">
        {[
          { k: t.calificados, v: total },
          { k: t.analizados, v: datos.total_analizados ?? "—" },
          { k: t.prioridad, v: (datos.leads_calificados ?? []).filter((l) => (l.score_calificacion ?? 0) >= 80).length },
          { k: t.encontrados, v: pb?.total_encontrados ?? pb?.total_crudos ?? "—" },
        ].map((m) => (
          <div key={m.k} className="rounded-2xl border border-borde bg-panel/80 p-4">
            <p className="text-xs text-emerald-300">{m.k}</p>
            <p className="mt-1 text-2xl font-bold text-white">{m.v}</p>
          </div>
        ))}
      </div>

      {pb && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
          <Search className="size-3.5 text-emerald-400" /> {t.busquedas} ({pb.fuente}):
          {pb.busquedas?.map((b) => <Etiqueta key={b}>{b}</Etiqueta>)}
          {pb.avisos?.map((a) => <Etiqueta key={a} tono="ambar">{a}</Etiqueta>)}
        </div>
      )}

      <Panel
        titulo={t.leads}
        icono={<Users className="size-4" />}
        accion={
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-slate-500" />
              <input
                value={filtro}
                onChange={(e) => setFiltro(e.target.value)}
                placeholder={t.buscar}
                className="h-8 w-56 rounded-lg border border-borde bg-black/30 pr-3 pl-8 text-xs text-slate-200 outline-none focus:border-cyan-400"
              />
            </div>
            <label className="flex h-8 items-center gap-1.5 rounded-lg border border-borde bg-black/30 px-2.5 text-xs text-slate-400">
              <ArrowDownWideNarrow className="size-3.5" /> Score ≥
              <select
                value={minimo}
                onChange={(e) => setMinimo(Number(e.target.value))}
                className="bg-transparent text-slate-200 outline-none"
              >
                {[0, 50, 65, 80, 90].map((n) => (
                  <option key={n} value={n} className="bg-panel">{n}</option>
                ))}
              </select>
            </label>
          </div>
        }
      >
        {!leads.length ? (
          <Vacio>{total ? t.ningunoFiltro : t.sinLeads}</Vacio>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-emerald-300 uppercase">
                <tr className="border-b border-borde">
                  <th className="py-2 pr-3 font-medium">Score</th>
                  <th className="py-2 pr-3 font-medium">{t.negocio}</th>
                  <th className="py-2 pr-3 font-medium">{t.contacto}</th>
                  <th className="py-2 pr-3 font-medium">Google</th>
                  <th className="py-2 pr-3 font-medium">{t.gancho}</th>
                  <th className="py-2 font-medium" />
                </tr>
              </thead>
              <tbody>
                {leads.map((l, i) => {
                  const wa = enlaceWhatsApp(l);
                  const expandido = abierto === i;
                  return (
                    <Fragment key={`${l.nombre_negocio}-${i}`}>
                      <tr
                        onClick={() => setAbierto(expandido ? null : i)}
                        className={cx("cursor-pointer border-b border-borde/50 align-top transition hover:bg-white/[0.03]", expandido && "bg-white/[0.04]")}
                      >
                        <td className="py-3 pr-3">
                          <span className={cx("inline-grid size-10 place-items-center rounded-xl bg-gradient-to-br text-sm font-bold", colorScore(l.score_calificacion ?? 0))}>
                            {l.score_calificacion ?? "?"}
                          </span>
                        </td>
                        <td className="max-w-64 py-3 pr-3">
                          {/* Nombre limpio (sin palabras clave tras "|"), igual que en el CRM; el completo al pasar el ratón. */}
                          <p className="font-medium text-white" title={l.nombre_negocio}>
                            {limpiarNombre(l.nombre_negocio ?? "")}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">{l.direccion_zona}</p>
                        </td>
                        <td className="py-3 pr-3 text-xs whitespace-nowrap">
                          {l.telefono && (
                            <a href={`tel:${l.telefono.replace(/\s/g, "")}`} onClick={(e) => e.stopPropagation()} className="flex items-center gap-1.5 text-slate-300 hover:text-white">
                              <Phone className="size-3.5 text-emerald-400" /> {l.telefono}
                            </a>
                          )}
                          {l.sitio_web && (
                            <a
                              href={l.sitio_web}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="mt-1 flex max-w-48 items-center gap-1.5 truncate text-blue-300 hover:underline"
                            >
                              <Globe className="size-3.5 shrink-0 text-emerald-400" /> {dominio(l.sitio_web)}
                            </a>
                          )}
                          {l.email && <p className="mt-1 text-slate-400">{l.email}</p>}
                        </td>
                        <td className="py-3 pr-3 text-xs whitespace-nowrap">
                          {l.rating_google != null ? (
                            <span className="flex items-center gap-1 text-amber-300">
                              <Star className="size-3.5 fill-amber-300" /> {l.rating_google}
                              <span className="text-slate-500">({l.total_resenas ?? 0})</span>
                            </span>
                          ) : (
                            <span className="text-slate-600">—</span>
                          )}
                        </td>
                        <td className="max-w-md py-3 pr-3 text-slate-300">
                          <p className={cx(!expandido && "line-clamp-2")}>{l.gancho_personalizado}</p>
                        </td>
                        <td className="py-3">
                          <div className="flex items-center gap-2">
                            {wa ? (
                              <a
                                href={wa}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium whitespace-nowrap text-white transition hover:bg-emerald-500"
                                title={t.whatsappTitulo}
                              >
                                <MessageCircle className="size-3.5" /> {t.abrirWhatsapp}
                              </a>
                            ) : (
                              <span className="text-xs text-slate-600">{t.sinTelefono}</span>
                            )}
                            <ChevronDown className={cx("size-4 text-slate-500 transition", expandido && "rotate-180")} />
                          </div>
                        </td>
                      </tr>
                      {expandido && (
                        <tr className="border-b border-borde/50 bg-white/[0.04]">
                          <td />
                          <td colSpan={5} className="pr-3 pb-4">
                            <div className="flex flex-wrap items-start gap-4 rounded-xl border border-borde bg-black/30 p-4">
                              <div className="min-w-64 flex-1">
                                <p className="mb-1 text-xs text-emerald-300">{t.motivo}</p>
                                <p className="text-sm text-slate-300">{l.motivo_calificacion}</p>
                              </div>
                              <div className="flex gap-2">
                                {l.gancho_personalizado && <BotonCopiar texto={l.gancho_personalizado} etiqueta={t.copiarGancho} />}
                                {l.sitio_web && (
                                  <a
                                    href={l.sitio_web}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 px-2.5 py-1 text-xs text-slate-200 hover:border-cyan-400"
                                  >
                                    <ExternalLink className="size-3.5" /> Web
                                  </a>
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
