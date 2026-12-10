import type { Metadata } from "next";
import { PaginaEnConstruccion } from "@/components/app/pagina-en-construccion";

export const metadata: Metadata = { title: "Configuración · Condominios" };

export default function ConfiguracionPage({
  params,
}: {
  params: Promise<{ condominio: string }>;
}) {
  return (
    <PaginaEnConstruccion
      params={params}
      roles={["administrador"]}
      titulo="Configuración"
      descripcion="Aquí vas a cambiar el logo, el color, las cuentas de egreso y los conceptos de ingreso del condominio."
    />
  );
}
