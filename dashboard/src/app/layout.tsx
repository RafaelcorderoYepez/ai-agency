import type { Metadata } from "next";
import { Atkinson_Hyperlegible, Fraunces, Inter, JetBrains_Mono, Manrope, Plus_Jakarta_Sans, Space_Grotesk } from "next/font/google";
import { ProveedorIdioma } from "@/lib/i18n/idioma";
import "./globals.css";

// Dashboard interno, marca Malla AI (marca/DESIGN-malla-ai-dark.md): Inter en la interfaz,
// Space Grotesk en títulos y JetBrains Mono en datos, JSON y logs.
const grotesk = Space_Grotesk({ variable: "--fuente-grotesk", subsets: ["latin"] });
const jetbrains = JetBrains_Mono({ variable: "--fuente-jetbrains", subsets: ["latin"] });

// Fuentes de los documentos (propuestas, survey) y del modo "fuente legible" del menú de accesibilidad.
// En el layout raíz porque las propuestas se ven en el CRM, Clientes, el panel y /propuesta.
const manrope = Manrope({ variable: "--fuente-manrope", subsets: ["latin"] });
const fraunces = Fraunces({ variable: "--fuente-fraunces", subsets: ["latin"] });
const legible = Atkinson_Hyperlegible({ variable: "--fuente-legible", subsets: ["latin"], weight: ["400", "700"] });
// Marca Eje Operativo (marca/DESIGN-eje-operativo-light.md): Plus Jakarta Sans en títulos e Inter en el
// cuerpo de los documentos que recibe el cliente (propuestas y PDF).
const inter = Inter({ variable: "--fuente-inter", subsets: ["latin"] });
const jakarta = Plus_Jakarta_Sans({ variable: "--fuente-jakarta", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Malla AI",
  description: "Malla AI, la app interna de Eje Operativo: pipeline de agentes, CRM, clientes y diagnósticos.",
  icons: { icon: "/isotipo-malla-ai-circular-oscuro.svg" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${grotesk.variable} ${jetbrains.variable} ${manrope.variable} ${fraunces.variable} ${legible.variable} ${inter.variable} ${jakarta.variable} h-full antialiased`}>
      {/* Extensiones como ColorZilla añaden atributos al <body> antes de hidratar (cz-shortcut-listen).
          suppressHydrationWarning solo ignora los atributos de este elemento, no los de sus hijos. */}
      <body className="min-h-full font-sans" suppressHydrationWarning>
        <ProveedorIdioma>{children}</ProveedorIdioma>
      </body>
    </html>
  );
}
