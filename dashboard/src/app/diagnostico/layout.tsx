import type { Metadata } from "next";
import { Atkinson_Hyperlegible, Fraunces, Manrope } from "next/font/google";

// Fuentes del módulo de diagnóstico (survey y documentos del panel). Solo define variables CSS:
// el tema claro/oscuro del survey está en (publico)/layout.tsx y el panel usa el estilo del dashboard.
const manrope = Manrope({ variable: "--fuente-manrope", subsets: ["latin"] });
const fraunces = Fraunces({ variable: "--fuente-fraunces", subsets: ["latin"] });
// Fuente del modo "Fuente legible" del menú de accesibilidad (diseñada para baja visión).
const legible = Atkinson_Hyperlegible({ variable: "--fuente-legible", subsets: ["latin"], weight: ["400", "700"] });

export const metadata: Metadata = {
  title: "Diagnóstico tecnológico",
  description: "Diagnóstico digital para su negocio: cuéntenos qué necesita y le enviamos una propuesta.",
  robots: { index: false, follow: false },
};

export default function LayoutDiagnostico({ children }: LayoutProps<"/diagnostico">) {
  // display: contents → el div no altera el layout, pero sus variables CSS se heredan.
  return <div className={`${manrope.variable} ${fraunces.variable} ${legible.variable} contents`}>{children}</div>;
}
