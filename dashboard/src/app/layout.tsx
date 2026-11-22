import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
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

export const metadata: Metadata = {
  title: "Tu Agencia dentro de la IA",
  description: "Dashboard del pipeline de 5 agentes: investigación, copy, prospección, propuesta y construcción.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      {/* Extensiones como ColorZilla añaden atributos al <body> antes de hidratar (cz-shortcut-listen).
          suppressHydrationWarning solo ignora los atributos de este elemento, no los de sus hijos. */}
      <body className="min-h-full font-sans" suppressHydrationWarning>
        <ProveedorIdioma>{children}</ProveedorIdioma>
      </body>
    </html>
  );
}
