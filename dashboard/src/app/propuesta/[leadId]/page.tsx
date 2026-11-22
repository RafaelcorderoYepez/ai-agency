import type { Metadata } from "next";
import { Suspense } from "react";
import HojaPropuesta from "@/components/propuestas/HojaPropuesta";

export const metadata: Metadata = { title: "Propuesta", robots: { index: false, follow: false } };

// Propuesta personalizada de un lead, sola en la página (para imprimir o guardar como PDF). Protegida por src/proxy.ts.
export default function PaginaPropuesta({ params }: PageProps<"/propuesta/[leadId]">) {
  return (
    <Suspense>
      <HojaPropuesta params={params} />
    </Suspense>
  );
}
