import { ProveedorTema } from "@/components/diagnostico/Tema";

// Survey público: marca Eje Operativo en claro y oscuro (marca/DESIGN-eje-operativo-*.md), independiente del dashboard.
export default function LayoutPublico({ children }: { children: React.ReactNode }) {
  return (
    <ProveedorTema className="min-h-screen bg-eje-hielo font-doc text-eje-tinta antialiased oscuro:bg-eje-noche oscuro:text-eje-nieve print:bg-white">
      {children}
    </ProveedorTema>
  );
}
