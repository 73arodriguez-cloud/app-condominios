import { cn } from "@/lib/utils";
import { formatoMXN, type Centavos } from "@/lib/calculos";
import { CLASE_ESTADO, NOMBRE_ESTADO, type EstadoPeriodoTexto } from "@/lib/movimientos/reglas";

// Piezas de presentación sin estado (sirven en servidor y en navegador).

export function EtiquetaEstado({ estado, className }: { estado: EstadoPeriodoTexto; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-sm font-medium ring-1",
        CLASE_ESTADO[estado],
        className,
      )}
    >
      {NOMBRE_ESTADO[estado]}
    </span>
  );
}

type Saldos = {
  saldoInicial: Centavos;
  ingresos: Centavos;
  egresos: Centavos;
  saldoFinal: Centavos;
};

/** Saldo inicial + ingresos − egresos = saldo final, en una cuadrícula 2×2. */
export function ResumenSaldos({ saldos, className }: { saldos: Saldos; className?: string }) {
  const filas = [
    { etiqueta: "Saldo inicial", valor: formatoMXN(saldos.saldoInicial), clase: "" },
    { etiqueta: "Ingresos", valor: `+${formatoMXN(saldos.ingresos)}`, clase: "text-emerald-800" },
    { etiqueta: "Egresos", valor: `−${formatoMXN(saldos.egresos)}`, clase: "text-red-800" },
    { etiqueta: "Saldo final", valor: formatoMXN(saldos.saldoFinal), clase: "font-semibold" },
  ];
  return (
    <dl className={cn("grid grid-cols-2 gap-3 md:grid-cols-4", className)}>
      {filas.map((f) => (
        <div key={f.etiqueta} className="flex flex-col gap-0.5 rounded-xl bg-muted/60 px-3 py-2.5">
          <dt className="text-sm text-muted-foreground">{f.etiqueta}</dt>
          <dd className={cn("text-lg tabular-nums md:text-xl", f.clase)}>{f.valor}</dd>
        </div>
      ))}
    </dl>
  );
}
