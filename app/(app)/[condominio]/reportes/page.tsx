import type { Metadata } from "next";
import { PaginaEnConstruccion } from "@/components/app/pagina-en-construccion";

export const metadata: Metadata = { title: "Reportes · Condominios" };

export default function ReportesPage({
  params,
}: {
  params: Promise<{ condominio: string }>;
}) {
  return (
    <PaginaEnConstruccion
      params={params}
      roles={["administrador", "comite"]}
      titulo="Reportes"
      descripcion="Aquí vas a ver el reporte mensual, dejar observaciones y descargar el PDF con el logo del condominio."
    />
  );
}
