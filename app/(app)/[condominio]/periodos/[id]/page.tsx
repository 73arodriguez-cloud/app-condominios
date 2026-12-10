import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, ArrowRight, CircleCheck, CircleX, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import { EsqueletoPagina } from "@/components/app/esqueletos";
import { EtiquetaEstado, ResumenSaldos } from "@/components/movimientos/resumen-saldos";
import {
  BotonCambioEstado,
  ControlSaldoInicial,
  FormularioSaldoBanco,
} from "@/components/periodos/controles-periodo";
import { exigirRol } from "@/lib/auth/sesion";
import { aPesos, formatoMXN, nombrePeriodo } from "@/lib/calculos";
import {
  obtenerMovimientosDePeriodo,
  obtenerPeriodos,
  periodoAnteriorDe,
  resumirPeriodo,
  saldoFinalDePeriodo,
} from "@/lib/movimientos/consultas";
import { rutaMovimientos, type FiltroMovimientos } from "@/lib/movimientos/reglas";
import { esquemaId } from "@/lib/validaciones/movimientos";

export const metadata: Metadata = { title: "Mes · Condominios" };

type Props = { params: Promise<{ condominio: string; id: string }> };

export default function DetallePeriodoPage({ params }: Props) {
  return (
    <Suspense fallback={<EsqueletoPagina />}>
      <DetallePeriodo params={params} />
    </Suspense>
  );
}

function capitalizar(texto: string) {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

async function DetallePeriodo({ params }: Props) {
  const { condominio, id } = await params;
  await exigirRol(condominio, ["administrador"]);
  if (!esquemaId.safeParse(id).success) notFound();

  const periodos = await obtenerPeriodos(condominio);
  const periodo = periodos.find((p) => p.id === id);
  if (!periodo) notFound();

  const movimientos = await obtenerMovimientosDePeriodo(condominio, periodo.id);
  const resumen = resumirPeriodo(periodo, movimientos);
  const { validacion } = resumen;

  const anterior = periodoAnteriorDe(periodos, periodo);
  const esPrimero = !anterior && periodos[periodos.length - 1]?.id === periodo.id;
  const saldoEsperado = anterior ? await saldoFinalDePeriodo(condominio, anterior) : null;
  const saldoInicialDesfasado = saldoEsperado !== null && saldoEsperado !== periodo.saldoInicial;
  const cerrado = periodo.estado === "cerrado";

  const bloqueos = [...validacion.bloqueos];
  if (saldoInicialDesfasado && anterior && saldoEsperado !== null) {
    bloqueos.unshift(
      `El saldo inicial (${formatoMXN(periodo.saldoInicial)}) no coincide con el saldo final de ${nombrePeriodo(anterior)} (${formatoMXN(saldoEsperado)}).`,
    );
  }
  const puedeEnviar = bloqueos.length === 0;

  const enlaces: { filtro: FiltroMovimientos; texto: string; n: number }[] = [
    { filtro: "sin-clasificar", texto: "Ver sin clasificar", n: resumen.sinClasificar.size },
    { filtro: "sin-comprobante", texto: "Ver sin comprobante", n: resumen.sinComprobante.size },
    { filtro: "duplicados", texto: "Ver posibles duplicados", n: resumen.duplicados.size },
  ];

  const diferencia = validacion.detalle.diferencia;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-4 py-4 md:px-8 md:py-8">
      <div className="flex items-center gap-2">
        <Link
          href={`/${condominio}/periodos`}
          className="-ml-2 flex size-11 items-center justify-center rounded-full outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
          aria-label="Volver a periodos"
        >
          <ArrowLeft className="size-6" aria-hidden="true" />
        </Link>
        <h1 className="flex-1 text-2xl font-semibold">{capitalizar(nombrePeriodo(periodo))}</h1>
        <EtiquetaEstado estado={periodo.estado} />
      </div>

      <ResumenSaldos saldos={resumen} />

      <Link
        href={rutaMovimientos(condominio, { periodo: periodo.id })}
        className="flex min-h-12 items-center justify-between rounded-xl px-4 text-base font-medium ring-1 ring-foreground/10 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        Ver los {movimientos.length} movimientos del mes
        <ArrowRight className="size-5" aria-hidden="true" />
      </Link>

      {/* Saldo inicial */}
      {!cerrado && (saldoInicialDesfasado || esPrimero) ? (
        <section
          aria-labelledby="titulo-saldo-inicial"
          className={cn(
            "flex flex-col gap-3 rounded-xl p-4",
            saldoInicialDesfasado ? "bg-amber-50 text-amber-950 ring-1 ring-amber-300" : "ring-1 ring-foreground/10",
          )}
        >
          <h2 id="titulo-saldo-inicial" className="text-lg font-semibold">
            Saldo inicial
          </h2>
          {saldoInicialDesfasado && anterior && saldoEsperado !== null ? (
            <p className="text-base">
              {capitalizar(nombrePeriodo(anterior))} terminó con {formatoMXN(saldoEsperado)}, pero este mes
              empezó con {formatoMXN(periodo.saldoInicial)}. Pasa cuando se corrige el mes anterior después
              de abrir este.
            </p>
          ) : (
            <p className="text-base text-muted-foreground">
              Es el primer mes: el saldo inicial se escribe a mano. Los siguientes meses lo toman solos.
            </p>
          )}
          <ControlSaldoInicial
            condominioId={condominio}
            periodoId={periodo.id}
            primero={!anterior}
            valorInicial={aPesos(periodo.saldoInicial)}
            textoBoton={
              anterior && saldoEsperado !== null
                ? `Usar ${formatoMXN(saldoEsperado)}`
                : "Guardar saldo inicial"
            }
          />
        </section>
      ) : null}

      {/* Conciliación con el banco */}
      <section aria-labelledby="titulo-banco" className="flex flex-col gap-3 rounded-xl p-4 ring-1 ring-foreground/10">
        <h2 id="titulo-banco" className="text-lg font-semibold">
          Conciliación con el banco
        </h2>
        <dl className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-0.5">
            <dt className="text-sm text-muted-foreground">Estado de cuenta</dt>
            <dd className="text-lg tabular-nums">
              {periodo.saldoBancoCierre === null ? "Sin capturar" : formatoMXN(periodo.saldoBancoCierre)}
            </dd>
          </div>
          <div className="flex flex-col gap-0.5">
            <dt className="text-sm text-muted-foreground">Diferencia</dt>
            <dd
              className={cn(
                "text-lg font-semibold tabular-nums",
                diferencia === null ? "text-muted-foreground" : diferencia === 0 ? "text-emerald-800" : "text-red-800",
              )}
            >
              {diferencia === null ? "—" : formatoMXN(diferencia)}
            </dd>
          </div>
        </dl>
        {diferencia !== null && diferencia !== 0 ? (
          <p className="text-sm text-muted-foreground">
            {diferencia > 0
              ? "La app tiene más dinero que el banco: puede faltar registrar un egreso o sobrar un ingreso."
              : "El banco tiene más dinero que la app: puede faltar registrar un ingreso o sobrar un egreso."}
          </p>
        ) : null}
        {!cerrado ? (
          <FormularioSaldoBanco
            condominioId={condominio}
            periodoId={periodo.id}
            valorInicial={periodo.saldoBancoCierre === null ? "" : aPesos(periodo.saldoBancoCierre)}
          />
        ) : null}
      </section>

      {/* Validaciones para enviar a revisión */}
      {!cerrado ? (
        <section aria-labelledby="titulo-validaciones" className="flex flex-col gap-3">
          <h2 id="titulo-validaciones" className="text-lg font-semibold">
            Antes de enviar a revisión
          </h2>
          <ul className="flex flex-col gap-2">
            {bloqueos.map((b) => (
              <li
                key={b}
                className="flex items-start gap-2 rounded-lg bg-red-50 px-3 py-2.5 text-base text-red-900 ring-1 ring-red-300"
              >
                <CircleX className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
                <span>
                  <span className="sr-only">Bloqueo: </span>
                  {b}
                </span>
              </li>
            ))}
            {validacion.advertencias.map((a) => (
              <li
                key={a}
                className="flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2.5 text-base text-amber-950 ring-1 ring-amber-300"
              >
                <TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
                <span>
                  <span className="sr-only">Advertencia: </span>
                  {a}
                </span>
              </li>
            ))}
            {bloqueos.length === 0 && validacion.advertencias.length === 0 ? (
              <li className="flex items-start gap-2 rounded-lg bg-emerald-50 px-3 py-2.5 text-base text-emerald-900 ring-1 ring-emerald-300">
                <CircleCheck className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
                Todo en orden: el saldo cuadra y no hay pendientes.
              </li>
            ) : null}
          </ul>
          {enlaces.some((e) => e.n > 0) ? (
            <div className="flex flex-wrap gap-2">
              {enlaces
                .filter((e) => e.n > 0)
                .map((e) => (
                  <Link
                    key={e.filtro}
                    href={rutaMovimientos(condominio, { periodo: periodo.id, filtro: e.filtro })}
                    className="flex h-11 items-center gap-1.5 rounded-full px-4 text-base ring-1 ring-foreground/15 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    {e.texto} <span className="text-muted-foreground tabular-nums">{e.n}</span>
                  </Link>
                ))}
            </div>
          ) : null}
        </section>
      ) : null}

      {/* Acciones según el estado */}
      <div className="flex flex-col gap-3 border-t pt-4 md:flex-row">
        {periodo.estado === "abierto" ? (
          <>
            <BotonCambioEstado
              condominioId={condominio}
              periodoId={periodo.id}
              accion="en_revision"
              principal
              deshabilitado={!puedeEnviar}
              advertencias={validacion.advertencias}
            />
            {!puedeEnviar ? (
              <p className="text-sm text-muted-foreground md:self-center">
                Resuelve lo marcado en rojo para poder enviarlo.
              </p>
            ) : null}
          </>
        ) : null}
        {periodo.estado === "en_revision" ? (
          <>
            <BotonCambioEstado
              condominioId={condominio}
              periodoId={periodo.id}
              accion="cerrado"
              principal
              deshabilitado={!puedeEnviar}
              advertencias={validacion.advertencias}
            />
            <BotonCambioEstado condominioId={condominio} periodoId={periodo.id} accion="regresar" />
          </>
        ) : null}
        {cerrado ? (
          <BotonCambioEstado condominioId={condominio} periodoId={periodo.id} accion="reabrir" />
        ) : null}
      </div>
    </div>
  );
}
