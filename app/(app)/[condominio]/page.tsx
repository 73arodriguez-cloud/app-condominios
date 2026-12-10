import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, ChevronRight, CircleCheck, ListTodo, Plus, Wallet } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EsqueletoPagina } from "@/components/app/esqueletos";
import { EtiquetaEstado, ResumenSaldos } from "@/components/movimientos/resumen-saldos";
import { exigirRol, obtenerNombreUsuario } from "@/lib/auth/sesion";
import { NOMBRE_ROL } from "@/lib/auth/roles";
import { nombrePeriodo } from "@/lib/calculos";
import {
  elegirPeriodoPorDefecto,
  obtenerMovimientosDePeriodo,
  obtenerPeriodos,
  resumirPeriodo,
} from "@/lib/movimientos/consultas";
import { puedeCapturar, puedeEditarEnEstado, rutaMovimientos, type FiltroMovimientos } from "@/lib/movimientos/reglas";

export const metadata: Metadata = { title: "Inicio · Condominios" };

type Props = { params: Promise<{ condominio: string }> };

export default function InicioPage({ params }: Props) {
  return (
    <Suspense fallback={<EsqueletoPagina />}>
      <Inicio params={params} />
    </Suspense>
  );
}

async function Inicio({ params }: Props) {
  const { condominio } = await params;
  // El rol `actividades` no tiene Inicio (muestra dinero): va a Actividades.
  const { rol } = await exigirRol(condominio, ["administrador", "capturista", "comite"]);
  const [nombre, periodos] = await Promise.all([obtenerNombreUsuario(), obtenerPeriodos(condominio)]);

  const periodo = elegirPeriodoPorDefecto(periodos, rol);
  const movimientos = periodo ? await obtenerMovimientosDePeriodo(condominio, periodo.id) : [];
  const resumen = periodo ? resumirPeriodo(periodo, movimientos) : null;
  const captura = puedeCapturar(rol);

  const pendientes: { filtro: FiltroMovimientos; texto: string; n: number }[] = resumen
    ? [
        { filtro: "sin-clasificar", texto: "Sin clasificar", n: resumen.sinClasificar.size },
        { filtro: "sin-comprobante", texto: "Egresos sin comprobante", n: resumen.sinComprobante.size },
        { filtro: "duplicados", texto: "Posibles duplicados", n: resumen.duplicados.size },
      ]
    : [];
  const hayPendientes = pendientes.some((p) => p.n > 0);

  return (
    <div className="flex flex-col gap-5 px-4 py-5 md:px-8 md:py-8">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold text-balance">{nombre ? `Hola, ${nombre}` : "Hola"}</h1>
        <p className="text-base text-muted-foreground">
          Entraste como <span className="font-medium text-foreground">{NOMBRE_ROL[rol]}</span>
        </p>
      </div>

      {captura && periodo && puedeEditarEnEstado(periodo.estado, rol) ? (
        <Link
          href={`/${condominio}/movimientos/nuevo`}
          className="flex h-14 items-center justify-center gap-2 rounded-xl bg-primary text-lg font-medium text-primary-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 md:w-fit md:px-8"
        >
          <Plus className="size-6" aria-hidden="true" />
          Registrar movimiento
        </Link>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-full bg-(--condominio)/15">
                <Wallet className="size-5" aria-hidden="true" />
              </span>
              <CardTitle className="flex-1 text-lg">
                {rol === "comite" ? "Último mes cerrado" : "Saldo del mes"}
              </CardTitle>
              {periodo ? <EtiquetaEstado estado={periodo.estado} /> : null}
            </div>
            <CardDescription className="text-base capitalize">
              {periodo ? nombrePeriodo(periodo) : null}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {resumen && periodo ? (
              <>
                <ResumenSaldos saldos={resumen} className="md:grid-cols-2" />
                <Link
                  href={rutaMovimientos(condominio, { periodo: periodo.id })}
                  className="flex min-h-11 items-center justify-between rounded-lg px-1 text-base font-medium text-primary outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  Ver movimientos ({movimientos.length})
                  <ArrowRight className="size-5" aria-hidden="true" />
                </Link>
              </>
            ) : (
              <p className="text-base text-muted-foreground">
                {rol === "comite"
                  ? "Todavía no hay meses cerrados para revisar."
                  : rol === "administrador"
                    ? "Todavía no hay meses abiertos. Ábrelo en Más → Periodos."
                    : "Todavía no hay meses abiertos. Pide al administrador que abra el mes."}
              </p>
            )}
            {!periodo && rol === "administrador" ? (
              <Link
                href={`/${condominio}/periodos`}
                className="flex h-12 items-center justify-center rounded-lg bg-primary text-base font-medium text-primary-foreground"
              >
                Ir a Periodos
              </Link>
            ) : null}
          </CardContent>
        </Card>

        {captura ? (
          <Card>
            <CardHeader>
              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-full bg-(--condominio)/15">
                  <ListTodo className="size-5" aria-hidden="true" />
                </span>
                <CardTitle className="text-lg">Pendientes</CardTitle>
              </div>
              <CardDescription className="text-base">Lo que falta revisar en el mes.</CardDescription>
            </CardHeader>
            <CardContent>
              {!periodo ? (
                <p className="text-base text-muted-foreground">Por ahora no hay nada pendiente.</p>
              ) : hayPendientes ? (
                <ul className="divide-y overflow-hidden rounded-xl ring-1 ring-foreground/10">
                  {pendientes
                    .filter((p) => p.n > 0)
                    .map((p) => (
                      <li key={p.filtro}>
                        <Link
                          href={rutaMovimientos(condominio, { periodo: periodo.id, filtro: p.filtro })}
                          className="flex min-h-14 items-center gap-3 px-4 text-base outline-none hover:bg-muted focus-visible:bg-muted"
                        >
                          <span className="flex min-w-8 items-center justify-center rounded-full bg-amber-100 px-2 py-0.5 text-sm font-semibold text-amber-900 tabular-nums">
                            {p.n}
                          </span>
                          <span className="flex-1">{p.texto}</span>
                          <ChevronRight className="size-5 text-muted-foreground" aria-hidden="true" />
                        </Link>
                      </li>
                    ))}
                </ul>
              ) : (
                <p className="flex items-center gap-2 text-base text-emerald-800">
                  <CircleCheck className="size-5" aria-hidden="true" />
                  Todo al día: nada pendiente.
                </p>
              )}
            </CardContent>
          </Card>
        ) : null}
      </div>
    </div>
  );
}
