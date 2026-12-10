/**
 * Estado de resultados con el orden de la hoja "Consolidado":
 * saldo inicial → ingresos por concepto (orden del catálogo) → total ingresos →
 * egresos por cuenta (orden del catálogo) → total egresos → saldo final.
 *
 * Se incluyen TODOS los renglones del catálogo que se reciban (aunque estén en
 * $0), como en el Excel. Si se quieren ocultar cuentas inactivas sin
 * movimientos, la pantalla decide qué catálogo pasar; si un movimiento apunta
 * a una cuenta que no viene en el catálogo, no se pierde: aparece al final como
 * "Cuenta no encontrada en el catálogo".
 */
import { type Centavos, esCentavos, sumarCentavos } from "./dinero";
import { mesDeFecha } from "./fechas";
import type { ElementoCatalogo, MovimientoCalculo, TipoMovimiento } from "./tipos";

export const ETIQUETA_SIN_CONCEPTO = "Sin concepto";
export const ETIQUETA_SIN_CLASIFICAR = "Sin clasificar";
export const ETIQUETA_CONCEPTO_NO_ENCONTRADO = "Concepto no encontrado en el catálogo";
export const ETIQUETA_CUENTA_NO_ENCONTRADA = "Cuenta no encontrada en el catálogo";

export interface RenglonEstado {
  /** id del catálogo; `null` = "Sin concepto" / "Sin clasificar". */
  id: string | null;
  nombre: string;
  monto: Centavos;
}

export interface EstadoResultadosMensual {
  anio: number;
  mes: number;
  saldoInicial: Centavos;
  ingresos: RenglonEstado[];
  totalIngresos: Centavos;
  egresos: RenglonEstado[];
  totalEgresos: Centavos;
  saldoFinal: Centavos;
}

export interface EntradaEstadoMensual {
  anio: number;
  mes: number;
  saldoInicial: Centavos;
  /** Puede traer movimientos de otros meses: solo se toman los de anio/mes (hora de México). */
  movimientos: readonly MovimientoCalculo[];
  conceptosIngreso: readonly ElementoCatalogo[];
  cuentasEgreso: readonly ElementoCatalogo[];
}

export interface RenglonAcumulado {
  id: string | null;
  nombre: string;
  /** Un valor por cada mes de `meses`, en el mismo orden. */
  porMes: Centavos[];
  total: Centavos;
}

export interface FilaTotales {
  porMes: Centavos[];
  total: Centavos;
}

export interface EstadoResultadosAcumulado {
  anio: number;
  /** Meses incluidos, ej. [1, 2, …, 10]. */
  meses: number[];
  /** `total` = saldo inicial del primer mes. */
  saldoInicial: FilaTotales;
  ingresos: RenglonAcumulado[];
  totalIngresos: FilaTotales;
  egresos: RenglonAcumulado[];
  totalEgresos: FilaTotales;
  /** `total` = saldo final del último mes. */
  saldoFinal: FilaTotales;
  /** Estado mensual de cada mes, ya encadenado (saldo inicial = final del anterior). */
  mensual: EstadoResultadosMensual[];
}

export interface EntradaEstadoAcumulado {
  anio: number;
  /** Primer mes del rango (por defecto 1). Útil si el condominio empezó a mitad de año. */
  desdeMes?: number;
  /** Último mes incluido (ej. 10 para enero–octubre). */
  hastaMes: number;
  /** Saldo inicial de `desdeMes` (el único que se captura a mano). */
  saldoInicial: Centavos;
  movimientos: readonly MovimientoCalculo[];
  conceptosIngreso: readonly ElementoCatalogo[];
  cuentasEgreso: readonly ElementoCatalogo[];
}

interface Llave {
  id: string | null;
  nombre: string;
}

function validarMovimiento(m: MovimientoCalculo): void {
  if (!esCentavos(m.monto) || m.monto <= 0) {
    throw new RangeError(
      `El movimiento ${m.id} tiene un monto inválido (${String(m.monto)}): debe ser mayor a 0 y en centavos enteros.`,
    );
  }
}

function idClasificacion(m: MovimientoCalculo): string | null {
  return m.tipo === "ingreso" ? m.concepto_ingreso_id : m.cuenta_egreso_id;
}

function catalogoOrdenado(catalogo: readonly ElementoCatalogo[]): ElementoCatalogo[] {
  return [...catalogo].sort((a, b) => a.orden - b.orden || a.nombre.localeCompare(b.nombre, "es"));
}

/** Renglones en orden: catálogo → ids desconocidos → sin clasificar (si hay). */
function llavesRenglones(
  tipo: TipoMovimiento,
  catalogo: readonly ElementoCatalogo[],
  movimientos: readonly MovimientoCalculo[],
): Llave[] {
  const llaves: Llave[] = catalogoOrdenado(catalogo).map((c) => ({ id: c.id, nombre: c.nombre }));
  const conocidos = new Set(catalogo.map((c) => c.id));
  const desconocidos = new Set<string>();
  let haySinClasificar = false;
  for (const m of movimientos) {
    if (m.tipo !== tipo) continue;
    const id = idClasificacion(m);
    if (id === null) haySinClasificar = true;
    else if (!conocidos.has(id)) desconocidos.add(id);
  }
  const etiquetaDesconocido = tipo === "ingreso" ? ETIQUETA_CONCEPTO_NO_ENCONTRADO : ETIQUETA_CUENTA_NO_ENCONTRADA;
  for (const id of desconocidos) llaves.push({ id, nombre: etiquetaDesconocido });
  if (haySinClasificar) {
    llaves.push({ id: null, nombre: tipo === "ingreso" ? ETIQUETA_SIN_CONCEPTO : ETIQUETA_SIN_CLASIFICAR });
  }
  return llaves;
}

function sumarPorClasificacion(tipo: TipoMovimiento, movimientos: readonly MovimientoCalculo[]): Map<string | null, Centavos> {
  const sumas = new Map<string | null, Centavos>();
  for (const m of movimientos) {
    if (m.tipo !== tipo) continue;
    const id = idClasificacion(m);
    sumas.set(id, sumarCentavos([sumas.get(id) ?? 0, m.monto]));
  }
  return sumas;
}

function delMes(movimientos: readonly MovimientoCalculo[], anio: number, mes: number): MovimientoCalculo[] {
  return movimientos.filter((m) => {
    const f = mesDeFecha(m.fecha);
    return f.anio === anio && f.mes === mes;
  });
}

function validarRangoMes(mes: number, nombre: string): void {
  if (!Number.isInteger(mes) || mes < 1 || mes > 12) {
    throw new RangeError(`${nombre} inválido: ${String(mes)}. Debe ser de 1 a 12.`);
  }
}

/** Estado de resultados de un mes. */
export function estadoResultadosMensual(entrada: EntradaEstadoMensual): EstadoResultadosMensual {
  validarRangoMes(entrada.mes, "Mes");
  const movs = delMes(entrada.movimientos, entrada.anio, entrada.mes);
  movs.forEach(validarMovimiento);

  const construir = (tipo: TipoMovimiento, catalogo: readonly ElementoCatalogo[]): RenglonEstado[] => {
    const sumas = sumarPorClasificacion(tipo, movs);
    return llavesRenglones(tipo, catalogo, movs).map((l) => ({ ...l, monto: sumas.get(l.id) ?? 0 }));
  };

  const ingresos = construir("ingreso", entrada.conceptosIngreso);
  const egresos = construir("egreso", entrada.cuentasEgreso);
  const totalIngresos = sumarCentavos(ingresos.map((r) => r.monto));
  const totalEgresos = sumarCentavos(egresos.map((r) => r.monto));

  return {
    anio: entrada.anio,
    mes: entrada.mes,
    saldoInicial: entrada.saldoInicial,
    ingresos,
    totalIngresos,
    egresos,
    totalEgresos,
    saldoFinal: sumarCentavos([entrada.saldoInicial, totalIngresos, -totalEgresos]),
  };
}

/** Estado de resultados acumulado del año: una columna por mes más la columna total. */
export function estadoResultadosAcumulado(entrada: EntradaEstadoAcumulado): EstadoResultadosAcumulado {
  const desde = entrada.desdeMes ?? 1;
  validarRangoMes(desde, "Mes inicial");
  validarRangoMes(entrada.hastaMes, "Mes final");
  if (entrada.hastaMes < desde) {
    throw new RangeError("El mes final no puede ser anterior al mes inicial.");
  }

  const meses: number[] = [];
  for (let m = desde; m <= entrada.hastaMes; m++) meses.push(m);

  const delRango = entrada.movimientos.filter((m) => {
    const f = mesDeFecha(m.fecha);
    return f.anio === entrada.anio && f.mes >= desde && f.mes <= entrada.hastaMes;
  });

  // Estados mensuales encadenados.
  const mensual: EstadoResultadosMensual[] = [];
  let saldo = entrada.saldoInicial;
  for (const mes of meses) {
    const estado = estadoResultadosMensual({
      anio: entrada.anio,
      mes,
      saldoInicial: saldo,
      movimientos: delRango,
      conceptosIngreso: entrada.conceptosIngreso,
      cuentasEgreso: entrada.cuentasEgreso,
    });
    mensual.push(estado);
    saldo = estado.saldoFinal;
  }

  const construir = (tipo: TipoMovimiento, catalogo: readonly ElementoCatalogo[]): RenglonAcumulado[] =>
    llavesRenglones(tipo, catalogo, delRango).map((l) => {
      const porMes = mensual.map((e) => {
        const renglones = tipo === "ingreso" ? e.ingresos : e.egresos;
        return renglones.find((r) => r.id === l.id)?.monto ?? 0;
      });
      return { ...l, porMes, total: sumarCentavos(porMes) };
    });

  const fila = (valores: Centavos[], total: Centavos): FilaTotales => ({ porMes: valores, total });
  const totIng = mensual.map((e) => e.totalIngresos);
  const totEgr = mensual.map((e) => e.totalEgresos);
  const ultimo = mensual[mensual.length - 1];

  return {
    anio: entrada.anio,
    meses,
    saldoInicial: fila(
      mensual.map((e) => e.saldoInicial),
      entrada.saldoInicial,
    ),
    ingresos: construir("ingreso", entrada.conceptosIngreso),
    totalIngresos: fila(totIng, sumarCentavos(totIng)),
    egresos: construir("egreso", entrada.cuentasEgreso),
    totalEgresos: fila(totEgr, sumarCentavos(totEgr)),
    saldoFinal: fila(
      mensual.map((e) => e.saldoFinal),
      ultimo ? ultimo.saldoFinal : entrada.saldoInicial,
    ),
    mensual,
  };
}
