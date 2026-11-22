import { ProveedorTema } from "@/components/diagnostico/Tema";

// Survey público: estilo corporativo claro/oscuro, independiente del dashboard.
export default function LayoutPublico({ children }: { children: React.ReactNode }) {
  return (
    <ProveedorTema className="min-h-screen bg-slate-50 font-manrope text-slate-900 antialiased oscuro:bg-slate-950 oscuro:text-slate-100 print:bg-white">
      {children}
    </ProveedorTema>
  );
}
