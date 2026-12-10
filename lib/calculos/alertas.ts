/**
 * Alertas de desviación (§4.7). Umbral `u` como razón (0.40 = 40%).
 *
 * | Frecuencia | Referencia                                         | Alerta si                                   |
 * |------------|----------------------------------------------------|---------------------------------------------|
 * | mensual    | promedio de hasta 12 meses ANTERIORES              | gasto del mes > promedio × (1 + u)          |
 * | bimestral  | promedio de los cargos anteriores (solo meses con  | cargo del mes > promedio × (1 + u)          |
 * |            | cargo; los meses sin cargo NO cuentan como $0)     |                                             |
 * | eventual   | presupuesto anual                                  | acumulado del año > presupuesto anual       |
 * | todas      | presupuesto acumulado al mes                       | acumulado > presupuesto acumulado × (1 + u) |
 *
 * Sin meses de referencia no se alerta por promedio, solo por presupuesto.
 * Sin presupuesto (o presupuesto en $0) no se alerta por presupuesto.
 * Las comparaciones se hacen con enteros (BigInt) para que no haya errores de
 * redondeo justo en el límite.
 */
import { type Centavos, formatoMXN, formatoPorcentaje, sumarCentavos } from "./dinero";
import { type AnioMes, claveMes, mesDeFecha, nombreMes, sumarMeses } from "./fechas";
import type { Frecuencia, MovimientoCalculo } from "./tipos";

export const UMBRAL_POR_DEFECTO = 0.4;
/** Meses hacia atrás que se usan como referencia del promedio. */
export const MESES_REFERENCIA = 12;

export interface MontoMensual {
  anio: number;
  mes: number;
  monto: Centavos;
}

export interface CuentaParaAlertas {
  id: string;
  nombre: string;
  frecuencia: Frecuencia;
}

export type ReglaAlerta = "promedio_mensual" | "promedio_bimestral" | "presupuesto_anual" | "presupuesto_acumulado";

export interface Alerta {
  cuentaId: string;
  cuentaNombre: string;
  frecuencia: Frecuencia;
  regla: ReglaAlerta;
  /** Lo gastado: del mes (promedios) o acumulado del año (presupuesto). */
  monto: Centavos;
  /** Promedio (redondeado a centavos) o presupuesto contra el que se comparó. */
  referencia: Centavos;
  /** Razón de desviación: 1.34 = +134%. Redondear solo al mostrar. */
  desviacion: number;
  /** Cuántos meses formaron el promedio; `null` en reglas de presupuesto. */
  mesesReferencia: number | null;
  /** Texto listo para mostrar en el panel. */
  mensaje: string;
}

export interface EntradaAlertas {
  /** Periodo evaluado. */
  anio: number;
  mes: number;
  cuentas: readonly CuentaParaAlertas[];
  /**
   * Gasto real por id de cuenta y mes (historial cargado + meses capturados,
   * incluido el mes evaluado). Si un mes aparece varias veces se suma.
   */
  gastos: Readonly<Record<string, readonly MontoMensual[]>>;
  /** Presupuesto mensual por id de cuenta (Etapa 2). Opcional. */
  presupuestos?: Readonly<Record<string, readonly MontoMensual[]>>;
  /** Umbral como razón (0.40 = 40%). Por defecto 0.40. */
  umbral?: number;
  /**
   * Primer mes con información del condominio (historial o captura). Los meses
   * anteriores no cuentan en el promedio; desde este mes, un mes sin gasto en
   * una cuenta mensual cuenta como $0. Si no se indica, se toma el mes más
   * antiguo que aparezca en `gastos`.
   */
  inicioDatos?: AnioMes;
}

/** Agrupa egresos clasificados por cuenta y mes (hora de México), para usar como `gastos`. */
export function gastosMensualesPorCuenta(movimientos: readonly MovimientoCalculo[]): Record<string, MontoMensual[]> {
  const sumas = new Map<string, Map<string, MontoMensual>>();
  for (const m of movimientos) {
    if (m.tipo !== "egreso" || m.cuenta_egreso_id === null) continue;
    const { anio, mes } = mesDeFecha(m.fecha);
    const porMes = sumas.get(m.cuenta_egreso_id) ?? new Map<string, MontoMensual>();
    sumas.set(m.cuenta_egreso_id, porMes);
    const clave = claveMes({ anio, mes });
    const previo = porMes.get(clave);
    porMes.set(clave, { anio, mes, monto: sumarCentavos([previo?.monto ?? 0, m.monto]) });
  }
  const resultado: Record<string, MontoMensual[]> = {};
  for (const [cuenta, porMes] of sumas) {
    resultado[cuenta] = [...porMes.values()].sort((a, b) => a.anio - b.anio || a.mes - b.mes);
  }
  return resultado;
}

function indexar(montos: readonly MontoMensual[] | undefined): Map<string, Centavos> {
  const mapa = new Map<string, Centavos>();
  for (const m of montos ?? []) {
    const clave = claveMes(m);
    mapa.set(clave, sumarCentavos([mapa.get(clave) ?? 0, m.monto]));
  }
  return mapa;
}

function indiceMes({ anio, mes }: AnioMes): number {
  return anio * 12 + (mes - 1);
}

/** a > b × (1 + uBp/10000), en enteros. `nA` y `nB` permiten comparar promedios: (a/nA) > (b/nB)·(1+u). */
function excede(a: Centavos, nA: number, b: Centavos, nB: number, umbralBp: number): boolean {
  const izquierda = BigInt(a) * BigInt(nB) * BigInt(10000);
  const derecha = BigInt(b) * BigInt(nA) * BigInt(10000 + umbralBp);
  return izquierda > derecha;
}

/** Promedio redondeado a centavos (half up). */
function promedio(suma: Centavos, n: number): Centavos {
  return Math.floor((2 * suma + n) / (2 * n));
}

/** Calcula las alertas del periodo indicado. Las devuelve en el orden de `cuentas`. */
export function calcularAlertas(entrada: EntradaAlertas): Alerta[] {
  const umbral = entrada.umbral ?? UMBRAL_POR_DEFECTO;
  if (!Number.isFinite(umbral) || umbral < 0) {
    throw new RangeError("El umbral de alerta debe ser un número mayor o igual a 0 (ej. 0.40).");
  }
  const umbralBp = Math.round(umbral * 10000);
  const periodo: AnioMes = { anio: entrada.anio, mes: entrada.mes };
  const nombreDelMes = nombreMes(entrada.mes);

  // Primer mes con datos.
  let inicio = entrada.inicioDatos;
  if (!inicio) {
    for (const lista of Object.values(entrada.gastos)) {
      for (const m of lista) {
        if (!inicio || indiceMes(m) < indiceMes(inicio)) inicio = { anio: m.anio, mes: m.mes };
      }
    }
  }
  const indiceInicio = inicio ? indiceMes(inicio) : indiceMes(periodo);

  // Meses de referencia: los 12 anteriores al periodo, sin contar los previos al inicio de datos.
  const ventana: AnioMes[] = [];
  for (let k = MESES_REFERENCIA; k >= 1; k--) {
    const m = sumarMeses(periodo, -k);
    if (indiceMes(m) >= indiceInicio) ventana.push(m);
  }

  const alertas: Alerta[] = [];

  for (const cuenta of entrada.cuentas) {
    const gastos = indexar(entrada.gastos[cuenta.id]);
    const gastoMes = gastos.get(claveMes(periodo)) ?? 0;
    const base = { cuentaId: cuenta.id, cuentaNombre: cuenta.nombre, frecuencia: cuenta.frecuencia };

    // Reglas por promedio.
    if (cuenta.frecuencia === "mensual" && ventana.length > 0) {
      const n = ventana.length;
      const suma = sumarCentavos(ventana.map((m) => gastos.get(claveMes(m)) ?? 0));
      if (suma > 0 && excede(gastoMes, 1, suma, n, umbralBp)) {
        const referencia = promedio(suma, n);
        const desviacion = (gastoMes * n) / suma - 1;
        alertas.push({
          ...base,
          regla: "promedio_mensual",
          monto: gastoMes,
          referencia,
          desviacion,
          mesesReferencia: n,
          mensaje:
            `${cuenta.nombre}: ${formatoMXN(gastoMes)} en ${nombreDelMes} contra un promedio de ` +
            `${formatoMXN(referencia)} de los ${n} meses anteriores (${formatoPorcentaje(desviacion)}).`,
        });
      }
    }

    if (cuenta.frecuencia === "bimestral" && gastoMes > 0) {
      const conCargo = ventana.map((m) => gastos.get(claveMes(m)) ?? 0).filter((v) => v > 0);
      const n = conCargo.length;
      if (n > 0) {
        const suma = sumarCentavos(conCargo);
        if (excede(gastoMes, 1, suma, n, umbralBp)) {
          const referencia = promedio(suma, n);
          const desviacion = (gastoMes * n) / suma - 1;
          alertas.push({
            ...base,
            regla: "promedio_bimestral",
            monto: gastoMes,
            referencia,
            desviacion,
            mesesReferencia: n,
            mensaje:
              `${cuenta.nombre}: cargo de ${formatoMXN(gastoMes)} en ${nombreDelMes} contra un promedio de ` +
              `${formatoMXN(referencia)} de los ${n} cargos anteriores (${formatoPorcentaje(desviacion)}).`,
          });
        }
      }
    }

    // Reglas por presupuesto.
    const presupuesto = indexar(entrada.presupuestos?.[cuenta.id]);
    if (presupuesto.size === 0) continue;

    const mesesDelAnio = (hasta: number): string[] => {
      const claves: string[] = [];
      for (let m = 1; m <= hasta; m++) claves.push(claveMes({ anio: entrada.anio, mes: m }));
      return claves;
    };
    const acumulado = sumarCentavos(mesesDelAnio(entrada.mes).map((c) => gastos.get(c) ?? 0));
    const presupuestoAcumulado = sumarCentavos(mesesDelAnio(entrada.mes).map((c) => presupuesto.get(c) ?? 0));
    const presupuestoAnual = sumarCentavos(mesesDelAnio(12).map((c) => presupuesto.get(c) ?? 0));

    if (cuenta.frecuencia === "eventual" && presupuestoAnual > 0 && acumulado > presupuestoAnual) {
      const desviacion = acumulado / presupuestoAnual - 1;
      alertas.push({
        ...base,
        regla: "presupuesto_anual",
        monto: acumulado,
        referencia: presupuestoAnual,
        desviacion,
        mesesReferencia: null,
        mensaje:
          `${cuenta.nombre}: acumulado del año ${formatoMXN(acumulado)} supera el presupuesto anual de ` +
          `${formatoMXN(presupuestoAnual)} (${formatoPorcentaje(desviacion)}).`,
      });
    }

    if (presupuestoAcumulado > 0 && excede(acumulado, 1, presupuestoAcumulado, 1, umbralBp)) {
      const desviacion = acumulado / presupuestoAcumulado - 1;
      alertas.push({
        ...base,
        regla: "presupuesto_acumulado",
        monto: acumulado,
        referencia: presupuestoAcumulado,
        desviacion,
        mesesReferencia: null,
        mensaje:
          `${cuenta.nombre}: acumulado a ${nombreDelMes} ${formatoMXN(acumulado)} contra un presupuesto acumulado de ` +
          `${formatoMXN(presupuestoAcumulado)} (${formatoPorcentaje(desviacion)}).`,
      });
    }
  }

  return alertas;
}
