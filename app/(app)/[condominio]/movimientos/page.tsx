import type { Metadata } from "next";
import { PaginaEnConstruccion } from "@/components/app/pagina-en-construccion";

export const metadata: Metadata = { title: "Movimientos · Condominios" };

// Dinero: el rol `actividades` nunca entra (lo manda a Actividades).
export default function MovimientosPage({
  params,
}: {
  params: Promise<{ condominio: string }>;
}) {
  return (
    <PaginaEnConstruccion
      params={params}
      roles={["administrador", "capturista"]}
      titulo="Movimientos"
      descripcion="Aquí vas a registrar ingresos y egresos con su comprobante, desde el celular y en menos de 30 segundos."
    />
  );
}
