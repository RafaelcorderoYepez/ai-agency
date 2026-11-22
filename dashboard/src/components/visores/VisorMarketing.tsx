"use client";

import { Layout, Mail, Megaphone, MessageCircle } from "lucide-react";
import { useState } from "react";
import type { Copy } from "@/lib/tipos";
import { BotonCopiar, cx, Lista, Panel, Parrafo, Pestanas, Vacio } from "../ui";

type Tab = "landing" | "emails" | "mensajes" | "anuncios";

/** Contador de caracteres con alerta si supera el límite de la plataforma. */
function Largo({ texto, max }: { texto: string; max: number }) {
  return (
    <span className={cx("font-mono text-xs", texto.length > max ? "text-rose-400" : "text-slate-500")}>
      {texto.length}/{max}
    </span>
  );
}

export default function VisorMarketing({ datos }: { datos: Copy }) {
  const [tab, setTab] = useState<Tab>("landing");
  const lp = datos.landing_page;
  const wa = datos.mensaje_whatsapp_linkedin;

  return (
    <div>
      <Pestanas<Tab>
        activa={tab}
        onCambio={setTab}
        opciones={[
          { id: "landing", etiqueta: "Landing", icono: <Layout className="size-4" /> },
          { id: "emails", etiqueta: "Cold emails", icono: <Mail className="size-4" /> },
          { id: "mensajes", etiqueta: "WhatsApp / LinkedIn", icono: <MessageCircle className="size-4" /> },
          { id: "anuncios", etiqueta: "Anuncios", icono: <Megaphone className="size-4" /> },
        ]}
      />

      {tab === "landing" &&
        (lp ? (
          <Panel>
            <div className="mx-auto max-w-3xl py-6 text-center">
              <h3 className="bg-gradient-to-r from-white via-purple-100 to-fuchsia-200 bg-clip-text text-3xl leading-tight font-bold text-transparent">
                {lp.titular_principal}
              </h3>
              <Parrafo className="mx-auto mt-4 max-w-2xl text-base">{lp.subtitular}</Parrafo>
              <div className="mx-auto mt-6 max-w-xl text-left">
                <Lista items={lp.bullets_beneficios} marcador="✦" />
              </div>
              {lp.llamado_a_la_accion && (
                <span className="mt-7 inline-block rounded-xl bg-gradient-to-r from-purple-600 to-fuchsia-600 px-6 py-3 font-semibold text-white shadow-lg shadow-fuchsia-900/50">
                  {lp.llamado_a_la_accion}
                </span>
              )}
            </div>
            <div className="flex justify-end">
              <BotonCopiar
                etiqueta="Copiar todo"
                texto={[lp.titular_principal, lp.subtitular, ...(lp.bullets_beneficios ?? []).map((b) => `• ${b}`), lp.llamado_a_la_accion]
                  .filter(Boolean)
                  .join("\n\n")}
              />
            </div>
          </Panel>
        ) : (
          <Vacio>Sin copy de landing</Vacio>
        ))}

      {tab === "emails" && (
        <div className="grid gap-4 lg:grid-cols-3">
          {(datos.secuencia_cold_email ?? []).map((e, i) => (
            <Panel
              key={i}
              titulo={`Día ${e.dia ?? i + 1}`}
              icono={<Mail className="size-4" />}
              accion={<BotonCopiar texto={`Asunto: ${e.asunto ?? ""}\n\n${e.cuerpo ?? ""}`} />}
            >
              <p className="mb-3 text-sm">
                <span className="text-purple-300">Asunto: </span>
                <span className="font-medium text-white">{e.asunto}</span>
              </p>
              <Parrafo>{e.cuerpo}</Parrafo>
              <p className="mt-3 text-right font-mono text-xs text-slate-500">{(e.cuerpo ?? "").split(/\s+/).filter(Boolean).length} palabras</p>
            </Panel>
          ))}
          {!datos.secuencia_cold_email?.length && <Vacio>Sin emails</Vacio>}
        </div>
      )}

      {tab === "mensajes" && (
        <div className="grid gap-4 md:grid-cols-2">
          {[
            { k: "Primer contacto", v: wa?.primer_contacto },
            { k: "Si pide más información", v: wa?.respuesta_si_pide_info },
          ].map((m) => (
            <Panel key={m.k} titulo={m.k} icono={<MessageCircle className="size-4" />} accion={m.v ? <BotonCopiar texto={m.v} /> : undefined}>
              {m.v ? (
                <div className="rounded-2xl rounded-tl-sm border border-emerald-500/20 bg-emerald-950/30 p-4">
                  <Parrafo>{m.v}</Parrafo>
                </div>
              ) : (
                <Vacio>Sin mensaje</Vacio>
              )}
            </Panel>
          ))}
        </div>
      )}

      {tab === "anuncios" && (
        <div className="grid gap-4 lg:grid-cols-2">
          {(datos.anuncios_meta_google ?? []).map((a, i) => (
            <Panel key={i} titulo={a.plataforma ?? `Anuncio ${i + 1}`} icono={<Megaphone className="size-4" />}>
              {a.gancho_visual && (
                <div className="mb-4 rounded-xl border border-dashed border-purple-500/40 bg-purple-500/5 p-3">
                  <p className="mb-1 text-xs text-purple-300">Gancho visual</p>
                  <Parrafo>{a.gancho_visual}</Parrafo>
                </div>
              )}
              {a.copy_principal && (
                <div className="mb-3">
                  <div className="mb-1 flex items-center justify-between">
                    <p className="text-xs text-purple-300">Copy principal</p>
                    <BotonCopiar texto={a.copy_principal} />
                  </div>
                  <Parrafo>{a.copy_principal}</Parrafo>
                </div>
              )}
              {a.titulo_anuncio && (
                <p className="text-sm">
                  <span className="text-purple-300">Título: </span>
                  <span className="font-semibold text-white">{a.titulo_anuncio}</span>
                </p>
              )}
              {a.titulares?.length ? (
                <div className="mb-4">
                  <p className="mb-2 text-xs text-purple-300">Titulares (máx. 30)</p>
                  <ul className="space-y-1.5">
                    {a.titulares.map((t) => (
                      <li key={t} className="flex items-center justify-between gap-3 rounded-lg bg-black/30 px-3 py-2 text-sm text-blue-300">
                        {t} <Largo texto={t} max={30} />
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {a.descripciones?.length ? (
                <div>
                  <p className="mb-2 text-xs text-purple-300">Descripciones (máx. 90)</p>
                  <ul className="space-y-1.5">
                    {a.descripciones.map((t) => (
                      <li key={t} className="flex items-center justify-between gap-3 rounded-lg bg-black/30 px-3 py-2 text-sm text-slate-300">
                        {t} <Largo texto={t} max={90} />
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </Panel>
          ))}
        </div>
      )}
    </div>
  );
}
