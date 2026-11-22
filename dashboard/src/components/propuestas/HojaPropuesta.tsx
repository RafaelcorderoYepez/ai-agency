"use client";

import { Loader2 } from "lucide-react";
import { use, useEffect, useState } from "react";
import { propuestaAMarkdown } from "@/lib/crm/propuesta";
import type { Lead } from "@/lib/crm/tipos";
import type { Cliente } from "@/lib/clientes/tipos";
import Markdown from "../diagnostico/Markdown";
import { estiloMarca, FirmaYPie, Membrete, type Destinatario } from "./Membrete";
import { useAgencia } from "./useAgencia";

/** La propuesta personalizada de un lead, en papel blanco y sin interfaz: lista para imprimir o PDF. */
export default function HojaPropuesta({ params }: { params: Promise<{ leadId: string }> }) {
  const { leadId } = use(params);
  const agencia = useAgencia();
  const [lead, setLead] = useState<Lead | null>(null);
  const [cliente, setCliente] = useState<Cliente | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([fetch(`/api/crm/leads/${leadId}`, { cache: "no-store" }), fetch(`/api/clientes?lead=${leadId}`, { cache: "no-store" })])
      .then(async ([rl, rc]) => {
        const jl = await rl.json();
        if (!rl.ok) throw new Error(jl.error ?? `Error ${rl.status}`);
        setLead(jl);
        if (rc.ok) setCliente((await rc.json())[0] ?? null);
      })
      .catch((e: Error) => setError(e.message));
  }, [leadId]);

  if (error) return <p className="p-10 text-center text-slate-700">{error}</p>;
  if (!lead) return <div className="grid min-h-screen place-items-center text-slate-400"><Loader2 className="size-6 animate-spin" /></div>;
  if (!lead.propuesta_ia) return <p className="p-10 text-center text-slate-700">Este lead aún no tiene propuesta personalizada.</p>;

  const idioma = lead.propuesta_ia.meta?.idioma === "en" ? "en" : "es";
  const para: Destinatario = {
    empresa: cliente?.nombre_negocio ?? lead.nombre_negocio,
    razon_social: cliente?.razon_social,
    contacto: cliente?.contacto_nombre ?? lead.contacto_nombre,
    email: cliente?.email ?? lead.email,
    telefono: cliente?.telefono ?? lead.telefono,
  };
  return (
    <div className="min-h-screen bg-white text-slate-900" data-listo="1">
      <article lang={idioma} className="mx-auto max-w-4xl px-6 py-10 sm:px-12 print:max-w-none print:p-0" style={estiloMarca(agencia)}>
        <Membrete agencia={agencia} para={para} fecha={new Date(lead.propuesta_ia_fecha ?? lead.updated_at)} numero={`P-${lead.id.slice(0, 8).toUpperCase()}`} idioma={idioma} />
        <Markdown texto={propuestaAMarkdown(lead.propuesta_ia)} />
        <FirmaYPie agencia={agencia} para={para} idioma={idioma} />
      </article>
    </div>
  );
}
