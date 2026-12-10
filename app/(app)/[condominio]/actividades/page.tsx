import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CalendarPlus, ChevronRight, ImageIcon, Images, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { EsqueletoPagina } from "@/components/app/esqueletos";
import { EtiquetaEstado } from "@/components/movimientos/resumen-saldos";
import { SelectorMes } from "@/components/movimientos/selector-mes";
import { exigirRol } from "@/lib/auth/sesion";
import { formatoFechaCorta, nombrePeriodo } from "@/lib/calculos";
import {
  elegirPeriodoActividades,
  obtenerActividadesDePeriodo,
  obtenerPeriodosEstado,
  obtenerSecciones,
  periodosVisibles,
  type ActividadLista,
} from "@/lib/actividades/consultas";
import { mesAdmiteActividades, puedeCrearActividad } from "@/lib/actividades/reglas";
import { NOMBRE_ESTADO } from "@/lib/movimientos/reglas";
import { NOMBRE_ESTADO_ACTIVIDAD } from "@/lib/validaciones/actividades";

export const metadata: Metadata = { title: "Actividades · Condominios" };

type Props = {
  params: Promise<{ condominio: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

// Todos los roles ven Actividades; RLS decide qué filas ve cada uno
// (rol actividades: las suyas y las "lista"; comité: las "lista" de meses cerrados).
export default function ActividadesPage(props: Props) {
  return (
    <Suspense fallback={<EsqueletoPagina />}>
      <Actividades {...props} />
    </Suspense>
  );
}

function capitalizar(texto: string) {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

async function Actividades({ params, searchParams }: Props) {
  const { condominio } = await params;
  const { rol } = await exigirRol(condominio, ["administrador", "capturista", "actividades", "comite"]);
  const busqueda = await searchParams;
  const periodoParam = typeof busqueda.periodo === "string" ? busqueda.periodo : undefined;

  const periodos = periodosVisibles(await obtenerPeriodosEstado(condominio), rol);
  const periodo = periodos.find((p) => p.id === periodoParam) ?? elegirPeriodoActividades(periodos);

  if (!periodo) {
    return (
      <div className="flex flex-col gap-4 px-4 py-5 md:px-8 md:py-8">
        <h1 className="text-2xl font-semibold">Actividades</h1>
        <div className="flex flex-col items-center gap-3 rounded-2xl bg-muted/50 px-6 py-10 text-center">
          <CalendarPlus className="size-10 text-muted-foreground" aria-hidden="true" />
          <p className="text-base text-muted-foreground">
            {rol === "comite"
              ? "Todavía no hay meses cerrados para revisar."
              : rol === "administrador"
                ? "Primero abre el mes en Periodos para empezar la bitácora."
                : "Todavía no hay meses abiertos. Pide al administrador que abra el mes."}
          </p>
          {rol === "administrador" ? (
            <Link
              href={`/${condominio}/periodos`}
              className="flex h-12 items-center justify-center rounded-lg bg-primary px-6 text-base font-medium text-primary-foreground"
            >
              Ir a Periodos
            </Link>
          ) : null}
        </div>
      </div>
    );
  }

  const [actividades, secciones] = await Promise.all([
    obtenerActividadesDePeriodo(condominio, periodo.id),
    obtenerSecciones(condominio),
  ]);
  const crear = puedeCrearActividad(rol) && mesAdmiteActividades(periodo.estado, rol);

  // Agrupar por sección, en el orden del catálogo.
  const ordenSeccion = new Map(secciones.map((s, i) => [s.id, i]));
  const grupos = new Map<string, { nombre: string; lista: ActividadLista[] }>();
  for (const a of actividades) {
    const g = grupos.get(a.seccionId) ?? { nombre: a.seccion, lista: [] };
    g.lista.push(a);
    grupos.set(a.seccionId, g);
  }
  const gruposOrdenados = [...grupos.entries()].sort(
    ([a], [b]) => (ordenSeccion.get(a) ?? 9999) - (ordenSeccion.get(b) ?? 9999),
  );
  const listas = actividades.filter((a) => a.estado === "lista").length;

  return (
    <div className="flex flex-col gap-4 px-4 py-4 pb-28 md:px-8 md:py-8">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Actividades</h1>
        {crear ? (
          <Link
            href={`/${condominio}/actividades/nueva`}
            className="hidden h-11 items-center gap-2 rounded-lg bg-primary px-4 text-base font-medium text-primary-foreground md:flex"
          >
            <Plus className="size-5" aria-hidden="true" />
            Nueva actividad
          </Link>
        ) : null}
      </div>

      <div className="flex flex-col gap-2 md:max-w-sm">
        <SelectorMes
          rutaBase={`/${condominio}/actividades`}
          seleccionado={periodo.id}
          opciones={periodos.map((p) => ({
            id: p.id,
            etiqueta: `${capitalizar(nombrePeriodo(p))} · ${NOMBRE_ESTADO[p.estado]}`,
          }))}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <EtiquetaEstado estado={periodo.estado} />
        {actividades.length > 0 ? (
          <p className="text-sm text-muted-foreground">
            {actividades.length} {actividades.length === 1 ? "actividad" : "actividades"}
            {rol !== "comite" ? ` · ${listas} lista${listas === 1 ? "" : "s"} para el reporte` : ""}
          </p>
        ) : null}
        {!crear && rol !== "comite" ? (
          <p className="text-sm text-muted-foreground">
            {periodo.estado === "cerrado" ? "Mes cerrado: solo lectura." : "En revisión: solo el administrador corrige."}
          </p>
        ) : null}
      </div>

      {actividades.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl bg-muted/50 px-6 py-10 text-center">
          <Images className="size-10 text-muted-foreground" aria-hidden="true" />
          <p className="text-base text-muted-foreground">
            {rol === "comite"
              ? "Este mes no tiene actividades publicadas."
              : "Este mes todavía no tiene actividades."}
          </p>
          {crear ? (
            <Link
              href={`/${condominio}/actividades/nueva`}
              className="flex h-12 items-center gap-2 rounded-lg bg-primary px-6 text-base font-medium text-primary-foreground"
            >
              <Plus className="size-5" aria-hidden="true" />
              Registrar la primera
            </Link>
          ) : null}
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {gruposOrdenados.map(([id, g]) => (
            <section key={id} aria-labelledby={`seccion-${id}`} className="flex flex-col gap-2">
              <h2 id={`seccion-${id}`} className="text-lg font-semibold">
                {g.nombre} <span className="text-base font-normal text-muted-foreground">({g.lista.length})</span>
              </h2>
              <ul className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">
                {g.lista.map((a) => (
                  <li key={a.id}>
                    <TarjetaActividad condominio={condominio} a={a} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {/* Botón flotante (celular), arriba de la barra inferior. No para el comité. */}
      {crear ? (
        <Link
          href={`/${condominio}/actividades/nueva`}
          aria-label="Nueva actividad"
          className="fixed right-[max(1rem,env(safe-area-inset-right))] bottom-[calc(4rem+env(safe-area-inset-bottom)+1rem)] z-30 flex size-16 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg outline-none focus-visible:ring-4 focus-visible:ring-ring/50 md:hidden"
        >
          <Plus className="size-8" aria-hidden="true" />
        </Link>
      ) : null}
    </div>
  );
}

function TarjetaActividad({ condominio, a }: { condominio: string; a: ActividadLista }) {
  return (
    <Link
      href={`/${condominio}/actividades/${a.id}`}
      className="flex min-h-20 items-center gap-3 rounded-xl bg-card p-2 ring-1 ring-foreground/10 outline-none active:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 md:hover:bg-muted/40"
    >
      {a.miniatura ? (
        // eslint-disable-next-line @next/next/no-img-element -- URL firmada temporal de Storage
        <img src={a.miniatura} alt="" className="size-16 shrink-0 rounded-lg object-cover" loading="lazy" />
      ) : (
        <span className="flex size-16 shrink-0 items-center justify-center rounded-lg bg-muted">
          <ImageIcon className="size-7 text-muted-foreground" aria-hidden="true" />
        </span>
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="line-clamp-2 text-base font-medium">{a.titulo}</p>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
          <span className="tabular-nums">{formatoFechaCorta(a.fecha)}</span>
          {a.fotos > 0 ? (
            <span>
              · {a.fotos} foto{a.fotos === 1 ? "" : "s"}
            </span>
          ) : null}
          <span
            className={cn(
              "rounded-full px-2 py-0.5 text-xs font-medium ring-1",
              a.estado === "lista"
                ? "bg-emerald-100 text-emerald-900 ring-emerald-700/20"
                : "bg-slate-100 text-slate-800 ring-slate-700/20",
            )}
          >
            {NOMBRE_ESTADO_ACTIVIDAD[a.estado]}
          </span>
        </div>
      </div>
      <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
    </Link>
  );
}
