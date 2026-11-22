import type { Metadata } from "next";
import Configuracion from "@/components/configuracion/Configuracion";

export const metadata: Metadata = { title: "Configuración · Tu Agencia dentro de la IA", robots: { index: false, follow: false } };

// Datos y branding de la agencia (membrete y firma de las propuestas). Protegido por src/proxy.ts.
export default function PaginaConfiguracion() {
  return <Configuracion />;
}
