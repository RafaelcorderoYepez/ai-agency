import type { Metadata } from "next";
import { Suspense } from "react";
import Crm from "@/components/crm/Crm";

export const metadata: Metadata = { title: "CRM · Tu Agencia dentro de la IA", robots: { index: false, follow: false } };

// CRM de leads (protegido por src/proxy.ts). Los datos se cargan en el cliente desde /api/crm/*.
export default function PaginaCrm() {
  return (
    <Suspense>
      <Crm />
    </Suspense>
  );
}
