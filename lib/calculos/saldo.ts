import { type Centavos, sumarCentavos } from "./dinero";

/** Saldo final = saldo inicial + Σ ingresos − Σ egresos (todo en centavos). */
export function saldoFinal(
  saldoInicial: Centavos,
  ingresos: readonly Centavos[],
  egresos: readonly Centavos[],
): Centavos {
  return sumarCentavos([saldoInicial, sumarCentavos(ingresos), -sumarCentavos(egresos)]);
}

/**
 * Diferencia de conciliación = saldo calculado − saldo del estado de cuenta.
 * Positivo: la app tiene más dinero que el banco (falta registrar un egreso o
 * sobra un ingreso). Negativo: el banco tiene más. Para enviar a revisión debe
 * ser 0.
 */
export function diferenciaConciliacion(saldoCalculado: Centavos, saldoBanco: Centavos): Centavos {
  return sumarCentavos([saldoCalculado, -saldoBanco]);
}

export interface TotalesMes {
  ingresos: readonly Centavos[];
  egresos: readonly Centavos[];
}

export interface SaldosMes {
  saldoInicial: Centavos;
  totalIngresos: Centavos;
  totalEgresos: Centavos;
  saldoFinal: Centavos;
}

/**
 * Encadena meses consecutivos: el saldo inicial de cada mes es el saldo final
 * del anterior. Solo el saldo inicial del primer mes se captura a mano.
 */
export function encadenarSaldos(saldoInicialPrimerMes: Centavos, meses: readonly TotalesMes[]): SaldosMes[] {
  const resultado: SaldosMes[] = [];
  let saldo = saldoInicialPrimerMes;
  for (const m of meses) {
    const totalIngresos = sumarCentavos(m.ingresos);
    const totalEgresos = sumarCentavos(m.egresos);
    const final = sumarCentavos([saldo, totalIngresos, -totalEgresos]);
    resultado.push({ saldoInicial: saldo, totalIngresos, totalEgresos, saldoFinal: final });
    saldo = final;
  }
  return resultado;
}
