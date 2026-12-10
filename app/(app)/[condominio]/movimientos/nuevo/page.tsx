import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { EsqueletoPagina } from "@/components/app/esqueletos";
import { FormularioMovimiento } from "@/components/movimientos/formulario-movimiento";
import { exigirRol } from "@/lib/auth/sesion";
import { hoyMexico, obtenerCatalogosConUso } from "@/lib/movimientos/consultas";
import { rutaMovimientos } from "@/lib/movimientos/reglas";
import type { DatosMovimiento } from "@/lib/validaciones/movimientos";

export const metadata: Metadata = { title: "Nuevo movimiento · Condominios" };

type Props = {
  params: Promise<{ condominio: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function NuevoMovimientoPage(props: Props) {
  return (
    <Suspense fallback={<EsqueletoPagina />}>
      <NuevoMovimiento {...props} />
    </Suspense>
  );
}

async function NuevoMovimiento({ params, searchParams }: Props) {
  const { condominio } = await params;
  await exigirRol(condominio, ["administrador", "capturista"]);
  const { tipo } = await searchParams;
  const { cuentas, conceptos } = await obtenerCatalogosConUso(condominio);

  const valores: DatosMovimiento = {
    tipo: tipo === "ingreso" ? "ingreso" : "egreso",
    monto: "",
    clasificacionId: "",
    fecha: hoyMexico(),
    descripcion: "",
    unidad: "",
    proveedor: "",
    referencia: "",
    notas: "",
    justificacion: "",
  };

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4 px-4 pt-3 md:px-8 md:py-8">
      <div className="flex items-center gap-2">
        <Link
          href={rutaMovimientos(condominio)}
          className="-ml-2 flex size-11 items-center justify-center rounded-full outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
          aria-label="Volver a movimientos"
        >
          <ArrowLeft className="size-6" aria-hidden="true" />
        </Link>
        <h1 className="text-xl font-semibold">Nuevo movimiento</h1>
      </div>
      <FormularioMovimiento
        condominioId={condominio}
        modo="crear"
        valores={valores}
        cuentas={cuentas}
        conceptos={conceptos}
        rutaCancelar={rutaMovimientos(condominio)}
      />
    </div>
  );
}
