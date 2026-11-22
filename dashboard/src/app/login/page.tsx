import { Suspense } from "react";
import FormLogin from "@/components/FormLogin";

export const metadata = { title: "Acceso · Tu Agencia dentro de la IA", robots: { index: false, follow: false } };

export default function PaginaLogin() {
  return (
    <Suspense>
      <FormLogin />
    </Suspense>
  );
}
