/**
 * Validaciones para enviar un mes a revisión del comité (§4.2).
 * Bloqueos: impiden enviar. Advertencias: se muestran, pero se puede enviar.
 */
import { type Centavos, formatoMXN } from "./dinero";
import { detectarPosiblesDuplicados } from "./duplicados";
import { diferenciaConciliacion, saldoFinal } from "./saldo";
import type { MovimientoCalculo } from "./tipos";

export interface EntradaValidacionCierre {
  /** Movimientos del periodo. */
  movimientos: readonly MovimientoCalculo[];
  saldoInicial: Centavos;
  /** Saldo del estado de cuenta al cierre; `null` si aún no se captura. */
  saldoBancoCierre: Centavos | null;
  /** Número de comprobantes por id de movimiento (los que no aparezcan cuentan como 0). */
  comprobantesPorMovimiento: Readonly<Record<string, number>>;
}

export interface ResultadoValidacionCierre {
  /** true si no hay bloqueos. */
  puedeEnviar: boolean;
  bloqueos: string[];
  advertencias: string[];
  /** Datos para que la pantalla enlace a los movimientos afectados. */
  detalle: {
    saldoCalculado: Centavos;
    /** saldo calculado − saldo banco; `null` si no hay saldo de banco. */
    diferencia: Centavos | null;
    movimientosSinClasificar: string[];
    egresosSinComprobante: string[];
    gruposDuplicados: string[][];
  };
}

function plural(n: number, singular: string, pluralTexto: string): string {
  return n === 1 ? singular : pluralTexto;
}

export function validarEnvioARevision(entrada: EntradaValidacionCierre): ResultadoValidacionCierre {
  const { movimientos, saldoInicial, saldoBancoCierre, comprobantesPorMovimiento } = entrada;
  const bloqueos: string[] = [];
  const advertencias: string[] = [];

  // 1. Movimientos sin clasificar.
  const movimientosSinClasificar = movimientos
    .filter((m) => (m.tipo === "ingreso" ? m.concepto_ingreso_id === null : m.cuenta_egreso_id === null))
    .map((m) => m.id);
  if (movimientosSinClasificar.length > 0) {
    const n = movimientosSinClasificar.length;
    bloqueos.push(
      `Hay ${n} ${plural(n, "movimiento sin clasificar", "movimientos sin clasificar")}. ` +
        "Asigna una cuenta o concepto a cada uno antes de enviar a revisión.",
    );
  }

  // 2. Conciliación con el estado de cuenta.
  const saldoCalculado = saldoFinal(
    saldoInicial,
    movimientos.filter((m) => m.tipo === "ingreso").map((m) => m.monto),
    movimientos.filter((m) => m.tipo === "egreso").map((m) => m.monto),
  );
  let diferencia: Centavos | null = null;
  if (saldoBancoCierre === null) {
    bloqueos.push("Falta capturar el saldo del estado de cuenta al cierre del mes.");
  } else {
    diferencia = diferenciaConciliacion(saldoCalculado, saldoBancoCierre);
    if (diferencia !== 0) {
      bloqueos.push(
        `El saldo calculado (${formatoMXN(saldoCalculado)}) no coincide con el saldo del estado de cuenta ` +
          `(${formatoMXN(saldoBancoCierre)}). Diferencia: ${formatoMXN(diferencia)}.`,
      );
    }
  }

  // 3. Egresos sin comprobante y sin justificación (advertencia).
  const egresosSinComprobante = movimientos
    .filter(
      (m) =>
        m.tipo === "egreso" &&
        (comprobantesPorMovimiento[m.id] ?? 0) === 0 &&
        (m.justificacion_sin_comprobante ?? "").trim() === "",
    )
    .map((m) => m.id);
  if (egresosSinComprobante.length > 0) {
    const n = egresosSinComprobante.length;
    advertencias.push(
      `Hay ${n} ${plural(n, "egreso sin comprobante", "egresos sin comprobante")}. ` +
        "Adjunta el comprobante o escribe una justificación breve.",
    );
  }

  // 4. Posibles duplicados sin revisar (advertencia).
  const gruposDuplicados = detectarPosiblesDuplicados(movimientos);
  if (gruposDuplicados.length > 0) {
    const n = gruposDuplicados.length;
    advertencias.push(
      `Hay ${n} ${plural(n, "grupo de posibles duplicados", "grupos de posibles duplicados")} sin revisar. ` +
        'Revisa cada uno y marca "Es correcto" o elimina el repetido.',
    );
  }

  return {
    puedeEnviar: bloqueos.length === 0,
    bloqueos,
    advertencias,
    detalle: { saldoCalculado, diferencia, movimientosSinClasificar, egresosSinComprobante, gruposDuplicados },
  };
}
