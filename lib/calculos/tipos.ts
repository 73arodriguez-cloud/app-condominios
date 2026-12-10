import type { Centavos } from "./dinero";

export type TipoMovimiento = "ingreso" | "egreso";

export type Frecuencia = "mensual" | "bimestral" | "eventual";

/**
 * Movimiento tal como lo necesitan los cálculos. Los nombres de campo siguen
 * la tabla `movimientos` (§5); el monto ya viene convertido con `aCentavos`
 * y siempre es positivo (el tipo da el signo).
 */
export interface MovimientoCalculo {
  id: string;
  /** "2026-10-23" (columna date) o fecha-hora ISO; se interpreta en hora de México. */
  fecha: string;
  tipo: TipoMovimiento;
  monto: Centavos;
  concepto_ingreso_id: string | null;
  cuenta_egreso_id: string | null;
  descripcion?: string | null;
  revisado_duplicado?: boolean;
  justificacion_sin_comprobante?: string | null;
}

/** Concepto de ingreso o cuenta de egreso del catálogo. */
export interface ElementoCatalogo {
  id: string;
  nombre: string;
  orden: number;
}
