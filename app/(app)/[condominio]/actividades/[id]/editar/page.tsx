import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { EsqueletoPagina } from "@/components/app/esqueletos";
import { FormularioActividad } from "@/components/actividades/formulario-actividad";
import { exigirRol } from "@/lib/auth/sesion";
import {
  datosDineroParaFormulario,
  esImagenVisible,
  obtenerActividad,
  obtenerSecciones,
} from "@/lib/actividades/consultas";
import { puedeEditarActividad, rutaActividades } from "@/lib/actividades/reglas";
import { esquemaId, type DatosActividad } from "@/lib/validaciones/actividades";

export const metadata: Metadata = { title: "Editar actividad · Condominios" };

type Props = { params: Promise<{ condominio: string; id: string }> };

export default function EditarActividadPage({ params }: Props) {
  return (
    <Suspense fallback={<EsqueletoPagina />}>
      <EditarActividad params={params} />
    </Suspense>
  );
}

async function EditarActividad({ params }: Props) {
  const { condominio, id } = await params;
  const { rol, usuario } = await exigirRol(condominio, ["administrador", "capturista", "actividades"]);
  if (!esquemaId.safeParse(id).success) notFound();

  const a = await obtenerActividad(condominio, id);
  if (!a) redirect(rutaActividades(condominio));
  const detalle = `/${condominio}/actividades/${a.id}`;
  if (!puedeEditarActividad({ rol, usuarioId: usuario.id, creadoPor: a.creadoPor, estadoPeriodo: a.periodo.estado })) {
    redirect(detalle);
  }

  const [secciones, dinero] = await Promise.all([
    obtenerSecciones(condominio),
    // Para rol actividades devuelve null sin consultar nada de dinero.
    datosDineroParaFormulario(condominio, rol, a.id),
  ]);
  // Secciones activas, más la actual aunque ya esté desactivada.
  const opciones = secciones
    .filter((s) => s.activo || s.id === a.seccionId)
    .map((s) => ({ id: s.id, nombre: s.nombre }));

  const valores: DatosActividad = {
    seccionId: a.seccionId,
    fecha: a.fecha,
    titulo: a.titulo,
    descripcion: a.descripcion ?? "",
    lista: a.estado === "lista",
  };

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4 px-4 pt-3 md:px-8 md:py-8">
      <div className="flex items-center gap-2">
        <Link
          href={detalle}
          className="-ml-2 flex size-11 items-center justify-center rounded-full outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
          aria-label="Volver a la actividad"
        >
          <ArrowLeft className="size-6" aria-hidden="true" />
        </Link>
        <h1 className="text-xl font-semibold">Editar actividad</h1>
      </div>
      <FormularioActividad
        condominioId={condominio}
        modo="editar"
        actividadId={a.id}
        valores={valores}
        secciones={opciones}
        fotosGuardadas={a.evidencias.map((e) => ({
          id: e.id,
          url: e.url,
          pie: e.pie ?? "",
          esImagen: e.tipo === "foto" && esImagenVisible(e.tipoContenido),
          nombre: e.nombreArchivo ?? "Archivo",
        }))}
        dinero={dinero}
        rutaCancelar={detalle}
      />
    </div>
  );
}
