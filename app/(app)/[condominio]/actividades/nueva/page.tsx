import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { EsqueletoPagina } from "@/components/app/esqueletos";
import { FormularioActividad } from "@/components/actividades/formulario-actividad";
import { exigirRol } from "@/lib/auth/sesion";
import { datosDineroParaFormulario, obtenerSecciones } from "@/lib/actividades/consultas";
import { rutaActividades } from "@/lib/actividades/reglas";
import { hoyMexico } from "@/lib/movimientos/consultas";
import type { DatosActividad } from "@/lib/validaciones/actividades";

export const metadata: Metadata = { title: "Nueva actividad · Condominios" };

type Props = { params: Promise<{ condominio: string }> };

export default function NuevaActividadPage(props: Props) {
  return (
    <Suspense fallback={<EsqueletoPagina />}>
      <NuevaActividad {...props} />
    </Suspense>
  );
}

async function NuevaActividad({ params }: Props) {
  const { condominio } = await params;
  // El comité solo lee: no entra aquí.
  const { rol } = await exigirRol(condominio, ["administrador", "capturista", "actividades"]);
  const [secciones, dinero] = await Promise.all([
    obtenerSecciones(condominio),
    // Para rol actividades devuelve null sin consultar nada de dinero.
    datosDineroParaFormulario(condominio, rol),
  ]);
  const activas = secciones.filter((s) => s.activo);

  const valores: DatosActividad = {
    seccionId: activas.length === 1 ? activas[0]!.id : "",
    fecha: hoyMexico(),
    titulo: "",
    descripcion: "",
    lista: false,
  };

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4 px-4 pt-3 md:px-8 md:py-8">
      <div className="flex items-center gap-2">
        <Link
          href={rutaActividades(condominio)}
          className="-ml-2 flex size-11 items-center justify-center rounded-full outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
          aria-label="Volver a actividades"
        >
          <ArrowLeft className="size-6" aria-hidden="true" />
        </Link>
        <h1 className="text-xl font-semibold">Nueva actividad</h1>
      </div>
      <FormularioActividad
        condominioId={condominio}
        modo="crear"
        valores={valores}
        secciones={activas.map((s) => ({ id: s.id, nombre: s.nombre }))}
        dinero={dinero}
        rutaCancelar={rutaActividades(condominio)}
      />
    </div>
  );
}
