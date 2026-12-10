import type { Metadata } from "next";
import { PaginaEnConstruccion } from "@/components/app/pagina-en-construccion";

export const metadata: Metadata = { title: "Actividades · Condominios" };

// Todos los roles ven Actividades (cada uno con su filtro en RLS).
export default function ActividadesPage({
  params,
}: {
  params: Promise<{ condominio: string }>;
}) {
  return (
    <PaginaEnConstruccion
      params={params}
      roles={["administrador", "capturista", "actividades", "comite"]}
      titulo="Actividades"
      descripcion="Aquí vas a llevar la bitácora de trabajos del condominio con fotos de antes y después."
    />
  );
}
