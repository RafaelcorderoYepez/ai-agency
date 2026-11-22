import type { Metadata } from "next";
import { Suspense } from "react";
import Clientes from "@/components/clientes/Clientes";

export const metadata: Metadata = { title: "Clientes · Tu Agencia dentro de la IA", robots: { index: false, follow: false } };

// Clientes (leads ganados): onboarding, contrato y pagos. Protegido por src/proxy.ts.
export default function PaginaClientes() {
  return (
    <Suspense>
      <Clientes />
    </Suspense>
  );
}
