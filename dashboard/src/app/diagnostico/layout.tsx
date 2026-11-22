import type { Metadata } from "next";

// Las fuentes (Manrope, Fraunces y la legible) se cargan en el layout raíz; aquí solo los metadatos.
export const metadata: Metadata = {
  title: "Diagnóstico tecnológico",
  description: "Diagnóstico digital para su negocio: cuéntenos qué necesita y le enviamos una propuesta.",
  robots: { index: false, follow: false },
};

export default function LayoutDiagnostico({ children }: LayoutProps<"/diagnostico">) {
  return children;
}
