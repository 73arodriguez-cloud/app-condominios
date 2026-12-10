import type { Metadata } from "next";
import { PaginaEnConstruccion } from "@/components/app/pagina-en-construccion";

export const metadata: Metadata = { title: "Usuarios · Condominios" };

export default function UsuariosPage({
  params,
}: {
  params: Promise<{ condominio: string }>;
}) {
  return (
    <PaginaEnConstruccion
      params={params}
      roles={["administrador"]}
      titulo="Usuarios"
      descripcion="Aquí vas a invitar personas por correo y decidir qué puede hacer cada una."
    />
  );
}
