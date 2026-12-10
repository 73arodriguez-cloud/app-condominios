import { Suspense } from "react";
import { EnConstruccion } from "@/components/app/en-construccion";
import { EsqueletoPagina } from "@/components/app/esqueletos";
import { exigirRol } from "@/lib/auth/sesion";
import type { Rol } from "@/lib/auth/roles";

type Props = {
  params: Promise<{ condominio: string }>;
  roles: readonly Rol[];
  titulo: string;
  descripcion: string;
};

/**
 * Página provisional que YA revisa el rol en el servidor (aunque todavía no
 * muestre datos). Así, cuando se llene, la protección ya está en su lugar.
 */
export function PaginaEnConstruccion(props: Props) {
  return (
    <Suspense fallback={<EsqueletoPagina />}>
      <Contenido {...props} />
    </Suspense>
  );
}

async function Contenido({ params, roles, titulo, descripcion }: Props) {
  const { condominio } = await params;
  await exigirRol(condominio, roles);
  return <EnConstruccion titulo={titulo} descripcion={descripcion} />;
}
