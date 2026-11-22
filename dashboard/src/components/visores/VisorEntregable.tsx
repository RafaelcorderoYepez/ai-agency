"use client";

import { MousePointerClick } from "lucide-react";
import { agentePorNumero, tieneDatos, type NumeroAgente } from "@/lib/agentes";
import { useT } from "@/lib/i18n/idioma";
import type { Proyecto } from "@/lib/tipos";
import { ICONOS } from "../TarjetaAgente";
import VisorComercial from "./VisorComercial";
import VisorConstructor from "./VisorConstructor";
import VisorInvestigador from "./VisorInvestigador";
import VisorMarketing from "./VisorMarketing";
import VisorProspectador from "./VisorProspectador";

export default function VisorEntregable({ proyecto, numero }: { proyecto: Proyecto | null; numero: NumeroAgente | null }) {
  const t = useT();
  const agente = numero ? agentePorNumero(numero) : undefined;
  if (!proyecto || !agente || !tieneDatos(proyecto[agente.columna])) {
    return (
      <div className="flex items-center justify-center gap-3 rounded-2xl border border-dashed border-borde py-14 text-sm text-slate-500">
        <MousePointerClick className="size-5" />
        {t.dashboard.seleccionaTarjeta}
      </div>
    );
  }
  const Icono = ICONOS[agente.numero];

  return (
    <div>
      <div className="mb-5 flex items-center gap-3">
        <div className="grid size-9 place-items-center rounded-lg bg-gradient-to-br from-purple-500 to-fuchsia-600 text-white">
          <Icono className="size-4" />
        </div>
        <h2 className="text-xl font-semibold text-white">
          {t.dashboard.entregable} · {agente.numero}. {t.agentes[agente.numero].nombre}
        </h2>
        <code className="text-xs text-fuchsia-300">{agente.columna}</code>
      </div>
      {agente.numero === 1 && <VisorInvestigador datos={proyecto.output_research!} />}
      {agente.numero === 2 && <VisorMarketing datos={proyecto.output_copy!} />}
      {agente.numero === 3 && <VisorProspectador datos={proyecto.output_leads!} />}
      {agente.numero === 4 && <VisorComercial datos={proyecto.output_propuesta!} />}
      {agente.numero === 5 && <VisorConstructor datos={proyecto.output_construccion!} proyectoId={proyecto.id} />}
    </div>
  );
}
