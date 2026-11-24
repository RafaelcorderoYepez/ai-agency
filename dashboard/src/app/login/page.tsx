import { Suspense } from "react";
import FormLogin from "@/components/FormLogin";

export const metadata = { title: "Acceso · Malla AI", robots: { index: false, follow: false } };

export default function PaginaLogin() {
  return (
    <Suspense>
      <FormLogin />
    </Suspense>
  );
}
