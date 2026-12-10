import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CalendarPlus, ChevronRight, Copy, FileWarning, Paperclip, Plus, Tag } from "lucide-react";
import { cn } from "@/lib/utils";
import { EsqueletoPagina } from "@/components/app/esqueletos";
import { EtiquetaEstado, ResumenSaldos } from "@/components/movimientos/resumen-saldos";
import { SelectorMes } from "@/components/movimientos/selector-mes";
import { exigirRol } from "@/lib/auth/sesion";
import { formatoFechaCorta, formatoMXN, nombrePeriodo } from "@/lib/calculos";
import {
  elegirPeriodoPorDefecto,
  obtenerMovimientosDePeriodo,
  obtenerPeriodos,
  resumirPeriodo,
  type MovimientoLista,
  type ResumenPeriodo,
} from "@/lib/movimientos/consultas";
import {
  esFiltro,
  FILTROS_MOVIMIENTOS,
  NOMBRE_ESTADO,
  NOMBRE_FILTRO,
  puedeCapturar,
  puedeEditarEnEstado,
  rutaMovimientos,
  type FiltroMovimientos,
} from "@/lib/movimientos/reglas";

export const metadata: Metadata = { title: "Movimientos · Condominios" };

type Props = {
  params: Promise<{ condominio: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function MovimientosPage(props: Props) {
  return (
    <Suspense fallback={<EsqueletoPagina />}>
      <Movimientos {...props} />
    </Suspense>
  );
}

function capitalizar(texto: string) {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

function filtrar(lista: MovimientoLista[], filtro: FiltroMovimientos, resumen: ResumenPeriodo) {
  switch (filtro) {
    case "ingresos":
      return lista.filter((m) => m.tipo === "ingreso");
    case "egresos":
      return lista.filter((m) => m.tipo === "egreso");
    case "sin-clasificar":
      return lista.filter((m) => resumen.sinClasificar.has(m.id));
    case "sin-comprobante":
      return lista.filter((m) => resumen.sinComprobante.has(m.id));
    case "duplicados":
      return lista.filter((m) => resumen.duplicados.has(m.id));
    default:
      return lista;
  }
}

async function Movimientos({ params, searchParams }: Props) {
  const { condominio } = await params;
  // El comité solo ve meses cerrados (RLS); el rol actividades nunca entra.
  const { rol } = await exigirRol(condominio, ["administrador", "capturista", "comite"]);
  const busqueda = await searchParams;
  const periodoParam = typeof busqueda.periodo === "string" ? busqueda.periodo : undefined;
  const filtroParam = busqueda.filtro;
  const filtro: FiltroMovimientos = esFiltro(filtroParam) ? filtroParam : "todos";

  const periodos = await obtenerPeriodos(condominio);
  const periodo =
    periodos.find((p) => p.id === periodoParam) ?? elegirPeriodoPorDefecto(periodos, rol);
  const captura = puedeCapturar(rol);

  if (!periodo) {
    return (
      <div className="flex flex-col gap-4 px-4 py-5 md:px-8 md:py-8">
        <h1 className="text-2xl font-semibold">Movimientos</h1>
        <div className="flex flex-col items-center gap-3 rounded-2xl bg-muted/50 px-6 py-10 text-center">
          <CalendarPlus className="size-10 text-muted-foreground" aria-hidden="true" />
          <p className="text-base text-muted-foreground">
            {rol === "comite"
              ? "Todavía no hay meses cerrados para revisar."
              : rol === "administrador"
                ? "Primero abre el mes en Periodos para empezar a registrar."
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

  const movimientos = await obtenerMovimientosDePeriodo(condominio, periodo.id);
  const resumen = resumirPeriodo(periodo, movimientos);
  const visibles = filtrar(movimientos, filtro, resumen);
  const editable = puedeEditarEnEstado(periodo.estado, rol);

  const conteo: Record<FiltroMovimientos, number> = {
    todos: movimientos.length,
    ingresos: movimientos.filter((m) => m.tipo === "ingreso").length,
    egresos: movimientos.filter((m) => m.tipo === "egreso").length,
    "sin-clasificar": resumen.sinClasificar.size,
    "sin-comprobante": resumen.sinComprobante.size,
    duplicados: resumen.duplicados.size,
  };
  // Los filtros de pendientes solo se muestran si hay algo (menos ruido en el celular).
  const filtros = FILTROS_MOVIMIENTOS.filter(
    (f) => f === "todos" || f === "ingresos" || f === "egresos" || conteo[f] > 0 || f === filtro,
  );

  return (
    <div className="flex flex-col gap-4 px-4 py-4 md:px-8 md:py-8">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Movimientos</h1>
        {captura ? (
          <Link
            href={`/${condominio}/movimientos/nuevo`}
            className="hidden h-11 items-center gap-2 rounded-lg bg-primary px-4 text-base font-medium text-primary-foreground md:flex"
          >
            <Plus className="size-5" aria-hidden="true" />
            Nuevo movimiento
          </Link>
        ) : null}
      </div>

      <div className="flex flex-col gap-2 md:max-w-sm">
        <SelectorMes
          rutaBase={`/${condominio}/movimientos`}
          seleccionado={periodo.id}
          opciones={periodos.map((p) => ({
            id: p.id,
            etiqueta: `${capitalizar(nombrePeriodo(p))} · ${NOMBRE_ESTADO[p.estado]}`,
          }))}
        />
      </div>

      <div className="flex items-center gap-2">
        <EtiquetaEstado estado={periodo.estado} />
        {!editable && captura ? (
          <p className="text-sm text-muted-foreground">
            {periodo.estado === "cerrado"
              ? "Mes cerrado: solo lectura."
              : "En revisión: solo el administrador corrige."}
          </p>
        ) : null}
      </div>

      <ResumenSaldos saldos={resumen} />

      {/* Filtros: fila deslizable en el celular */}
      <nav aria-label="Filtros" className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
        <ul className="flex w-max gap-2">
          {filtros.map((f) => {
            const activo = f === filtro;
            const alerta = f === "sin-clasificar" || f === "sin-comprobante" || f === "duplicados";
            return (
              <li key={f}>
                <Link
                  href={rutaMovimientos(condominio, { periodo: periodo.id, filtro: f })}
                  aria-current={activo ? "page" : undefined}
                  scroll={false}
                  className={cn(
                    "flex h-11 items-center gap-1.5 rounded-full px-4 text-base whitespace-nowrap ring-1 outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                    activo
                      ? "bg-foreground text-background ring-foreground"
                      : alerta
                        ? "bg-amber-50 text-amber-950 ring-amber-300"
                        : "ring-foreground/15 hover:bg-muted",
                  )}
                >
                  {NOMBRE_FILTRO[f]}
                  <span className={cn("tabular-nums", activo ? "opacity-80" : "text-muted-foreground")}>
                    {conteo[f]}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {visibles.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl bg-muted/50 px-6 py-10 text-center">
          <p className="text-base text-muted-foreground">
            {movimientos.length === 0
              ? "Este mes todavía no tiene movimientos."
              : "No hay movimientos con este filtro."}
          </p>
          {captura && editable && movimientos.length === 0 ? (
            <Link
              href={`/${condominio}/movimientos/nuevo`}
              className="flex h-12 items-center gap-2 rounded-lg bg-primary px-6 text-base font-medium text-primary-foreground"
            >
              <Plus className="size-5" aria-hidden="true" />
              Registrar el primero
            </Link>
          ) : null}
        </div>
      ) : (
        <>
          {/* Celular: tarjetas */}
          <ul className="flex flex-col gap-2 md:hidden">
            {visibles.map((m) => (
              <li key={m.id}>
                <TarjetaMovimiento condominio={condominio} m={m} resumen={resumen} />
              </li>
            ))}
          </ul>

          {/* Computadora: tabla */}
          <div className="hidden overflow-hidden rounded-xl ring-1 ring-foreground/10 md:block">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted/60 text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">Fecha</th>
                  <th scope="col" className="px-4 py-3 font-medium">Descripción</th>
                  <th scope="col" className="px-4 py-3 font-medium">Cuenta o concepto</th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">Monto</th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    <span className="sr-only">Comprobante y avisos</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {visibles.map((m) => (
                  <tr key={m.id} className="hover:bg-muted/40">
                    <td className="px-4 py-3 whitespace-nowrap tabular-nums">{formatoFechaCorta(m.fecha)}</td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/${condominio}/movimientos/${m.id}`}
                        className="font-medium underline-offset-4 hover:underline"
                      >
                        {m.descripcion}
                      </Link>
                      {m.unidad ? <span className="ml-2 text-muted-foreground">{m.unidad}</span> : null}
                    </td>
                    <td className="px-4 py-3">
                      {m.clasificacion ?? <span className="text-amber-800">Sin clasificar</span>}
                    </td>
                    <td
                      className={cn(
                        "px-4 py-3 text-right whitespace-nowrap tabular-nums",
                        m.tipo === "ingreso" ? "text-emerald-800" : "text-red-800",
                      )}
                    >
                      {m.tipo === "ingreso" ? "+" : "−"}
                      {formatoMXN(m.monto)}
                    </td>
                    <td className="px-4 py-3">
                      <Indicadores m={m} resumen={resumen} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Botón flotante (celular), arriba de la barra inferior */}
      {captura && editable ? (
        <Link
          href={`/${condominio}/movimientos/nuevo`}
          aria-label="Nuevo movimiento"
          className="fixed right-[max(1rem,env(safe-area-inset-right))] bottom-[calc(4rem+env(safe-area-inset-bottom)+1rem)] z-30 flex size-16 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg outline-none focus-visible:ring-4 focus-visible:ring-ring/50 md:hidden"
        >
          <Plus className="size-8" aria-hidden="true" />
        </Link>
      ) : null}
    </div>
  );
}

function Indicadores({ m, resumen }: { m: MovimientoLista; resumen: ResumenPeriodo }) {
  return (
    <span className="flex items-center gap-2">
      {m.comprobantes > 0 ? (
        <span className="flex items-center gap-0.5 text-muted-foreground" title="Tiene comprobante">
          <Paperclip className="size-4" aria-hidden="true" />
          <span className="sr-only">Tiene comprobante</span>
          {m.comprobantes > 1 ? <span className="text-xs tabular-nums">{m.comprobantes}</span> : null}
        </span>
      ) : null}
      {resumen.sinComprobante.has(m.id) ? (
        <span className="text-amber-800" title="Sin comprobante">
          <FileWarning className="size-4" aria-hidden="true" />
          <span className="sr-only">Sin comprobante</span>
        </span>
      ) : null}
      {resumen.duplicados.has(m.id) ? (
        <span className="text-amber-800" title="Posible duplicado">
          <Copy className="size-4" aria-hidden="true" />
          <span className="sr-only">Posible duplicado</span>
        </span>
      ) : null}
    </span>
  );
}

function TarjetaMovimiento({
  condominio,
  m,
  resumen,
}: {
  condominio: string;
  m: MovimientoLista;
  resumen: ResumenPeriodo;
}) {
  return (
    <Link
      href={`/${condominio}/movimientos/${m.id}`}
      className="flex min-h-16 items-center gap-3 rounded-xl bg-card p-3 ring-1 ring-foreground/10 outline-none active:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-baseline justify-between gap-2">
          <p className="truncate text-base font-medium">{m.descripcion}</p>
          <p
            className={cn(
              "shrink-0 text-base font-semibold tabular-nums",
              m.tipo === "ingreso" ? "text-emerald-800" : "text-red-800",
            )}
          >
            {m.tipo === "ingreso" ? "+" : "−"}
            {formatoMXN(m.monto)}
          </p>
        </div>
        <div className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
          <span className="flex min-w-0 items-center gap-1.5">
            <span className="shrink-0 tabular-nums">{formatoFechaCorta(m.fecha)}</span>
            <span aria-hidden="true">·</span>
            {m.clasificacion ? (
              <span className="truncate">{m.clasificacion}</span>
            ) : (
              <span className="flex items-center gap-1 text-amber-800">
                <Tag className="size-3.5" aria-hidden="true" />
                Sin clasificar
              </span>
            )}
          </span>
          <Indicadores m={m} resumen={resumen} />
        </div>
      </div>
      <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
    </Link>
  );
}
