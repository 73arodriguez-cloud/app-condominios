// Datos que reciben las plantillas de PDF. Llegan YA calculados (con
// lib/calculos): las plantillas solo acomodan y dan formato, no suman nada.

import type { Centavos } from "@/lib/calculos";

export const TIPOS_REPORTE = ["finanzas", "actividades"] as const;
export type TipoReporte = (typeof TIPOS_REPORTE)[number];

export type EstadoPeriodo = "abierto" | "en_revision" | "cerrado";

/** Imagen lista para incrustar (react-pdf solo acepta JPG y PNG). */
export interface ImagenPdf {
  data: Buffer;
  format: "png" | "jpg";
}

export interface CondominioPdf {
  nombre: string;
  /** Color principal ya validado (#rrggbb). */
  color: string;
  /** Blanco o casi negro, el que mejor se lea sobre `color`. */
  colorTexto: string;
  logo: ImagenPdf | null;
}

export interface PeriodoPdf {
  id: string;
  anio: number;
  mes: number;
  estado: EstadoPeriodo;
  /** "octubre 2026" */
  nombre: string;
}

export interface RenglonPdf {
  nombre: string;
  monto: Centavos;
}

export interface EgresoPdf {
  id: string;
  /** "23/10/2026" */
  fecha: string;
  concepto: string;
  cuenta: string;
  monto: Centavos;
}

export interface MesTendencia {
  anio: number;
  mes: number;
  /** "oct 26" */
  etiqueta: string;
  ingresos: Centavos;
  egresos: Centavos;
  /** false si el mes no existe en la app (o el usuario no lo puede ver). */
  conDatos: boolean;
}

export interface ResumenFinanzas {
  saldoInicial: Centavos;
  totalIngresos: Centavos;
  /** Saldo inicial + ingresos (renglón "Total" del "Detalle de gastos"). */
  totalDisponible: Centavos;
  totalEgresos: Centavos;
  saldoFinal: Centavos;
}

export interface DatosFinanzas {
  condominio: CondominioPdf;
  periodo: PeriodoPdf;
  resumen: ResumenFinanzas;
  /** Ingresos por concepto (orden del catálogo). */
  ingresos: RenglonPdf[];
  /** Egresos por cuenta con monto (orden del catálogo). */
  egresosPorCuenta: RenglonPdf[];
  /** Detalle de egresos del mes, por fecha. */
  egresos: EgresoPdf[];
  /** 12 meses terminando en el mes del reporte. */
  tendencia: MesTendencia[];
  /** "9 de diciembre de 2026" */
  generadoEn: string;
}

export interface FotoPdf {
  imagen: ImagenPdf;
  pie: string | null;
}

export interface ActividadPdf {
  id: string;
  titulo: string;
  /** "23 de octubre de 2026" */
  fecha: string;
  descripcion: string | null;
  fotos: FotoPdf[];
  /** Fotos que no se pudieron incluir (formato no compatible o no se descargaron). */
  fotosOmitidas: number;
}

export interface SeccionPdf {
  id: string;
  nombre: string;
  actividades: ActividadPdf[];
}

export interface DatosActividades {
  condominio: CondominioPdf;
  periodo: PeriodoPdf;
  secciones: SeccionPdf[];
  generadoEn: string;
}
