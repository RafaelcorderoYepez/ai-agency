import { Suspense } from "react";
import Cargando from "@/components/diagnostico/Cargando";
import Survey from "@/components/diagnostico/Survey";

// Survey público multi-step alimentado por config_diagnostico del proyecto.
export default function PaginaDiagnostico({ params }: PageProps<"/diagnostico/[proyectoId]">) {
  return (
    <Suspense fallback={<Cargando />}>
      <Survey params={params} />
    </Suspense>
  );
}
