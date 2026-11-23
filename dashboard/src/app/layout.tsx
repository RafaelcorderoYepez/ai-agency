import type { Metadata } from "next";
import { Atkinson_Hyperlegible, Fraunces, Geist, Geist_Mono, Inter, Manrope, Plus_Jakarta_Sans } from "next/font/google";
import { ProveedorIdioma } from "@/lib/i18n/idioma";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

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
  title: "Tu Agencia dentro de la IA",
  description: "Dashboard del pipeline de 5 agentes: investigación, copy, prospección, propuesta y construcción.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${geistSans.variable} ${geistMono.variable} ${manrope.variable} ${fraunces.variable} ${legible.variable} ${inter.variable} ${jakarta.variable} h-full antialiased`}>
      {/* Extensiones como ColorZilla añaden atributos al <body> antes de hidratar (cz-shortcut-listen).
          suppressHydrationWarning solo ignora los atributos de este elemento, no los de sus hijos. */}
      <body className="min-h-full font-sans" suppressHydrationWarning>
        <ProveedorIdioma>{children}</ProveedorIdioma>
      </body>
    </html>
  );
}
