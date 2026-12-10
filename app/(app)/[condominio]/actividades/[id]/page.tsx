import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, Link2, Pencil } from "lucide-react";
import { cn } from "@/lib/utils";
import { EsqueletoPagina } from "@/components/app/esqueletos";
import { BotonEliminarActividad, GaleriaActividad } from "@/components/actividades/acciones-actividad";
import { EtiquetaEstado } from "@/components/movimientos/resumen-saldos";
import { exigirRol } from "@/lib/auth/sesion";
import { aCentavos, formatoFechaLarga, formatoMXN, nombrePeriodo } from "@/lib/calculos";
import { esImagenVisible, obtenerActividad, obtenerFinanzasActividad } from "@/lib/actividades/consultas";
import { createClient } from "@/lib/supabase/server";
import {
  puedeBorrarActividad,
  puedeEditarActividad,
  rutaActividades,
  veDineroDeActividad,
} from "@/lib/actividades/reglas";
import { esquemaId, NOMBRE_ESTADO_ACTIVIDAD } from "@/lib/validaciones/actividades";

export const metadata: Metadata = { title: "Actividad · Condominios" };

type Props = { params: Promise<{ condominio: string; id: string }> };

export default function DetalleActividadPage({ params }: Props) {
  return (
    <Suspense fallback={<EsqueletoPagina />}>
      <DetalleActividad params={params} />
    </Suspense>
  );
}

async function DetalleActividad({ params }: Props) {
  const { condominio, id } = await params;
  const { rol, usuario } = await exigirRol(condominio, ["administrador", "capturista", "actividades", "comite"]);
  if (!esquemaId.safeParse(id).success) notFound();

  const a = await obtenerActividad(condominio, id);
  // Ya no existe o RLS no deja verla: se regresa a la lista en lugar de mostrar un error.
  if (!a) redirect(rutaActividades(condominio));

  const permiso = { rol, usuarioId: usuario.id, creadoPor: a.creadoPor, estadoPeriodo: a.periodo.estado };
  const editable = puedeEditarActividad(permiso);
  let borrable = puedeBorrarActividad({ ...permiso, estado: a.estado });
  if (borrable) {
    // Misma regla que la acción: la base dice si el borrado procede (p. ej. no ligada a dinero).
    const supabase = await createClient();
    const { data: sePuede } = await supabase.rpc("puede_borrar_actividad", { p_actividad: a.id });
    borrable = sePuede === true;
  }

  // Dinero: solo administrador y capturista. Para los demás roles ni se consulta.
  let dinero: { monto: string | null; movimiento: string | null; movimientoId: string | null } | null = null;
  if (veDineroDeActividad(rol)) {
    const f = await obtenerFinanzasActividad(condominio, a.id);
    if (f.montoInformativo !== null || f.movimientoId) {
      let movimiento: string | null = null;
      if (f.movimientoId) {
        const supabase = await createClient();
        const { data: m } = await supabase
          .from("movimientos")
          .select("descripcion, tipo, monto")
          .eq("condominio_id", condominio)
          .eq("id", f.movimientoId)
          .maybeSingle();
        movimiento = m
          ? `${m.descripcion} · ${m.tipo === "ingreso" ? "+" : "−"}${formatoMXN(aCentavos(m.monto))}`
          : "Movimiento ligado";
      }
      dinero = {
        monto: f.montoInformativo !== null ? formatoMXN(f.montoInformativo) : null,
        movimiento,
        movimientoId: f.movimientoId,
      };
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-4 md:px-8 md:py-8">
      <div className="flex items-center gap-2">
        <Link
          href={rutaActividades(condominio, a.periodo.id)}
          className="-ml-2 flex size-11 items-center justify-center rounded-full outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
          aria-label="Volver a actividades"
        >
          <ArrowLeft className="size-6" aria-hidden="true" />
        </Link>
        <p className="flex-1 truncate text-base text-muted-foreground capitalize">{nombrePeriodo(a.periodo)}</p>
        <EtiquetaEstado estado={a.periodo.estado} />
      </div>

      <section className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-medium text-muted-foreground">{a.seccion}</span>
          {rol !== "comite" ? (
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-xs font-medium ring-1",
                a.estado === "lista"
                  ? "bg-emerald-100 text-emerald-900 ring-emerald-700/20"
                  : "bg-slate-100 text-slate-800 ring-slate-700/20",
              )}
            >
              {a.estado === "lista" ? "Lista para el reporte" : NOMBRE_ESTADO_ACTIVIDAD[a.estado]}
            </span>
          ) : null}
        </div>
        <h1 className="text-2xl font-semibold text-balance">{a.titulo}</h1>
        <p className="text-base text-muted-foreground">{formatoFechaLarga(a.fecha)}</p>
        {a.descripcion ? <p className="text-base break-words whitespace-pre-line">{a.descripcion}</p> : null}
      </section>

      <section aria-labelledby="titulo-fotos" className="flex flex-col gap-3">
        <h2 id="titulo-fotos" className="text-lg font-semibold">
          Fotos
        </h2>
        {a.evidencias.length === 0 ? (
          <p className="text-base text-muted-foreground">Sin fotos.</p>
        ) : (
          <GaleriaActividad
            fotos={a.evidencias.map((e) => ({
              id: e.id,
              url: e.url,
              pie: e.pie,
              esImagen: e.tipo === "foto" && esImagenVisible(e.tipoContenido),
              nombre: e.nombreArchivo ?? "Archivo",
            }))}
          />
        )}
      </section>

      {dinero ? (
        <section aria-labelledby="titulo-dinero" className="flex flex-col gap-2 rounded-xl p-4 ring-1 ring-foreground/10">
          <h2 id="titulo-dinero" className="text-base font-semibold">
            Dinero relacionado
          </h2>
          {dinero.monto ? (
            <p className="text-base">
              Monto informativo: <span className="font-semibold tabular-nums">{dinero.monto}</span>
            </p>
          ) : null}
          {dinero.movimientoId ? (
            <Link
              href={`/${condominio}/movimientos/${dinero.movimientoId}`}
              className="flex min-h-11 items-center gap-2 text-base text-primary underline-offset-4 hover:underline"
            >
              <Link2 className="size-5 shrink-0" aria-hidden="true" />
              <span className="truncate">{dinero.movimiento}</span>
            </Link>
          ) : null}
        </section>
      ) : null}

      {editable ? (
        <div className="flex gap-3 border-t pt-4">
          <Link
            href={`/${condominio}/actividades/${a.id}/editar`}
            className="flex h-12 flex-1 items-center justify-center gap-2 rounded-lg bg-primary text-base font-medium text-primary-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <Pencil className="size-5" aria-hidden="true" />
            Editar
          </Link>
          {borrable ? (
            <BotonEliminarActividad condominioId={condominio} actividadId={a.id} titulo={a.titulo} />
          ) : null}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          {rol === "comite"
            ? "Solo lectura."
            : a.periodo.estado === "cerrado"
              ? "Este mes está cerrado: la actividad es de solo lectura."
              : a.periodo.estado === "en_revision"
                ? "Este mes está en revisión: solo el administrador puede corregirla."
                : "Esta actividad la registró otra persona: solo puedes verla."}
        </p>
      )}
    </div>
  );
}
