"use client";

import { use } from "react";
import { useT } from "@/lib/i18n/idioma";

export type ParamsDiagnostico = Promise<{ proyectoId: string }>;

/** Resuelve params (Promise) dentro del Suspense de la página. null si el id no es válido. */
export function useProyectoId(params: ParamsDiagnostico): number | null {
  const id = Number(use(params).proyectoId);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export function EnlaceInvalido() {
  return <div className="grid min-h-screen place-items-center font-doc-titulo text-2xl font-bold text-eje-marino oscuro:text-eje-nieve">{useT().survey.enlaceInvalido}</div>;
}
