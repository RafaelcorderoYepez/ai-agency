import { Suspense } from "react";
import Cargando from "@/components/diagnostico/Cargando";
import PanelAdmin from "@/components/diagnostico/PanelAdmin";

// Panel del consultor (protegido por src/proxy.ts): KPIs + tabla + detalle con motor de precios y documentos.
export default function PaginaAdmin({ params }: PageProps<"/diagnostico/[proyectoId]/admin">) {
  return (
    <Suspense fallback={<Cargando />}>
      <PanelAdmin params={params} />
    </Suspense>
  );
}
