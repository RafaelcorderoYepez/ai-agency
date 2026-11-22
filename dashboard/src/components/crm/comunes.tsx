"use client";

import { CalendarClock, Phone, Smartphone } from "lucide-react";
import { hoyISO } from "@/lib/crm/contacto";
import type { Etapa, Lead } from "@/lib/crm/tipos";
import { useT } from "@/lib/i18n/idioma";
import { cx } from "../ui";

export const COLOR_ETAPA: Record<Etapa, string> = {
  nuevo: "border-slate-500/50 bg-slate-500/10 text-slate-300",
  contactado: "border-sky-500/40 bg-sky-500/10 text-sky-300",
  respondio: "border-fuchsia-500/40 bg-fuchsia-500/10 text-fuchsia-200",
  reunion: "border-purple-400/50 bg-purple-500/15 text-purple-200",
  propuesta_enviada: "border-amber-500/40 bg-amber-500/10 text-amber-300",
  ganado: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
  perdido: "border-rose-500/30 bg-rose-500/5 text-rose-300/80",
};

export function EtiquetaEtapa({ etapa }: { etapa: Etapa }) {
  const t = useT().crm;
  return <span className={cx("inline-flex rounded-full border px-2.5 py-0.5 text-xs whitespace-nowrap", COLOR_ETAPA[etapa])}>{t.etapas[etapa]}</span>;
}

export function colorScore(s: number | null) {
  if (s == null) return "from-slate-700 to-slate-600 text-slate-300";
  if (s >= 80) return "from-emerald-500 to-teal-500 text-white";
  if (s >= 65) return "from-purple-500 to-fuchsia-500 text-white";
  return "from-slate-600 to-slate-500 text-slate-100";
}

export function Score({ valor, grande }: { valor: number | null; grande?: boolean }) {
  return (
    <span className={cx("inline-grid shrink-0 place-items-center rounded-lg bg-gradient-to-br font-bold", grande ? "size-11 text-base" : "size-8 text-xs", colorScore(valor))}>
      {valor ?? "–"}
    </span>
  );
}

/** Icono de móvil (WhatsApp probable) o fijo, con su explicación. */
export function TipoTelefono({ lead }: { lead: Pick<Lead, "telefono" | "whatsapp_probable"> }) {
  const t = useT().crm;
  if (!lead.telefono || lead.whatsapp_probable == null) return null;
  return lead.whatsapp_probable ? (
    <span title={t.movil} aria-label={t.movil}>
      <Smartphone className="size-3.5 text-emerald-400" />
    </span>
  ) : (
    <span title={t.fijo} aria-label={t.fijo}>
      <Phone className="size-3.5 text-slate-500" />
    </span>
  );
}

export const cerrado = (l: Pick<Lead, "etapa">) => l.etapa === "ganado" || l.etapa === "perdido";

/** ¿Tiene una acción para hoy o vencida (y sigue abierto)? */
export const pendienteHoy = (l: Lead) => !!l.proxima_accion_fecha && l.proxima_accion_fecha <= hoyISO() && !cerrado(l);

export function fechaCorta(iso: string, locale: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(locale, { day: "numeric", month: "short" });
}

/** Próxima acción con color: rojo si vencida, fucsia si es hoy. */
export function ProximaAccion({ lead, compacta }: { lead: Lead; compacta?: boolean }) {
  const t = useT();
  if (!lead.proxima_accion_fecha && !lead.proxima_accion) return null;
  const hoy = hoyISO();
  const f = lead.proxima_accion_fecha;
  const vencida = !!f && f < hoy && !cerrado(lead);
  const esHoy = f === hoy && !cerrado(lead);
  return (
    <span className={cx("flex min-w-0 items-center gap-1 text-xs", vencida ? "text-rose-300" : esHoy ? "text-fuchsia-300" : "text-slate-400")}>
      <CalendarClock className="size-3.5 shrink-0" />
      {f && <span className="shrink-0 font-medium">{vencida ? t.crm.vencida : esHoy ? t.crm.hoy : fechaCorta(f, t.locale)}</span>}
      {!compacta && lead.proxima_accion && <span className="truncate">· {lead.proxima_accion}</span>}
    </span>
  );
}
