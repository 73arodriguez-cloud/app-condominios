import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight } from "lucide-react";
import { EsqueletoPagina } from "@/components/app/esqueletos";
import { EtiquetaEstado } from "@/components/movimientos/resumen-saldos";
import { BotonAbrirMes } from "@/components/periodos/controles-periodo";
import { exigirRol } from "@/lib/auth/sesion";
import { claveMes, formatoMXN, nombrePeriodo, sumarMeses } from "@/lib/calculos";
import { mesActualMexico, obtenerPeriodos, saldoFinalDePeriodo } from "@/lib/movimientos/consultas";

export const metadata: Metadata = { title: "Periodos · Condominios" };

type Props = { params: Promise<{ condominio: string }> };

/** Meses que se muestran con su saldo final (los más recientes). */
const MAXIMO_MESES = 24;

export default function PeriodosPage({ params }: Props) {
  return (
    <Suspense fallback={<EsqueletoPagina />}>
      <Periodos params={params} />
    </Suspense>
  );
}

function capitalizar(texto: string) {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

async function Periodos({ params }: Props) {
  const { condominio } = await params;
  // Solo el administrador gestiona meses (el comité no).
  await exigirRol(condominio, ["administrador"]);

  const periodos = (await obtenerPeriodos(condominio)).slice(0, MAXIMO_MESES);
  const saldos = await Promise.all(periodos.map((p) => saldoFinalDePeriodo(condominio, p)));

  const ultimo = periodos[0] ?? null;
  const siguiente = ultimo ? sumarMeses(ultimo, 1) : mesActualMexico();
  const saldoUltimo = saldos[0] ?? null;

  return (
    <div className="flex flex-col gap-5 px-4 py-5 md:px-8 md:py-8">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">Periodos</h1>
        <p className="text-base text-muted-foreground">
          Abre cada mes, revísalo y ciérralo cuando cuadre con el banco.
        </p>
      </div>

      <BotonAbrirMes
        condominioId={condominio}
        primero={!ultimo}
        mesSugerido={claveMes(siguiente)}
        etiquetaMes={nombrePeriodo(siguiente)}
        saldoInicialTexto={saldoUltimo === null ? null : formatoMXN(saldoUltimo)}
      />

      {periodos.length === 0 ? (
        <p className="rounded-2xl bg-muted/50 px-6 py-10 text-center text-base text-muted-foreground">
          Todavía no hay meses. Abre el primero para empezar a registrar movimientos.
        </p>
      ) : (
        <ul className="grid gap-2 md:grid-cols-2 lg:grid-cols-3">
          {periodos.map((p, i) => (
            <li key={p.id}>
              <Link
                href={`/${condominio}/periodos/${p.id}`}
                className="flex min-h-16 items-center gap-3 rounded-xl bg-card p-4 ring-1 ring-foreground/10 outline-none active:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-lg font-medium">{capitalizar(nombrePeriodo(p))}</p>
                    <EtiquetaEstado estado={p.estado} />
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Saldo final{" "}
                    <span className="text-base font-medium text-foreground tabular-nums">
                      {formatoMXN(saldos[i] ?? 0)}
                    </span>
                  </p>
                </div>
                <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
