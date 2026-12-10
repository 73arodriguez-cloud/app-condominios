import type { Metadata } from "next";
import { PaginaEnConstruccion } from "@/components/app/pagina-en-construccion";

export const metadata: Metadata = { title: "Periodos · Condominios" };

export default function PeriodosPage({
  params,
}: {
  params: Promise<{ condominio: string }>;
}) {
  return (
    <PaginaEnConstruccion
      params={params}
      roles={["administrador"]}
      titulo="Periodos"
      descripcion="Aquí vas a abrir cada mes, revisarlo y cerrarlo cuando el comité lo apruebe."
    />
  );
}
