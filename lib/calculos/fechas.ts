/**
 * Fechas en la zona horaria del condominio (America/Mexico_City).
 *
 * Se usa Intl (incluido en Node y en los navegadores) para no depender de
 * librerías: un movimiento registrado el 31 de octubre a las 23:30 hora de
 * México pertenece a octubre aunque en UTC ya sea 1 de noviembre.
 */

export const ZONA_HORARIA = "America/Mexico_City";

export interface AnioMes {
  anio: number;
  /** 1 = enero … 12 = diciembre */
  mes: number;
}

export interface FechaLocal extends AnioMes {
  dia: number;
}

const MESES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
] as const;

const PARTES_MX = new Intl.DateTimeFormat("en-CA", {
  timeZone: ZONA_HORARIA,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function validarMes(mes: number): void {
  if (!Number.isInteger(mes) || mes < 1 || mes > 12) {
    throw new RangeError(`Mes inválido: ${String(mes)}. Debe ser de 1 a 12.`);
  }
}

/**
 * Día calendario en México de una fecha.
 *
 * - "2026-10-31" (columna `date` de Postgres): se toma tal cual.
 * - "2026-10-31T23:30" (sin zona): se interpreta como hora de México.
 * - "2026-11-01T05:30:00Z" o con desfase "-06:00": se convierte a hora de México.
 */
export function fechaLocal(fechaISO: string): FechaLocal {
  const texto = fechaISO.trim();
  const soloFecha = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?)?$/.exec(texto);
  if (soloFecha) {
    const anio = Number(soloFecha[1]);
    const mes = Number(soloFecha[2]);
    const dia = Number(soloFecha[3]);
    validarMes(mes);
    if (dia < 1 || dia > 31) throw new RangeError(`Fecha inválida: ${fechaISO}`);
    return { anio, mes, dia };
  }

  // Formato de Postgres timestamptz: "2026-11-01 05:30:00+00" → ISO estándar.
  const normalizado = texto.replace(" ", "T").replace(/([+-]\d{2})$/, "$1:00");
  const instante = new Date(normalizado);
  if (Number.isNaN(instante.getTime())) {
    throw new RangeError(`Fecha inválida: ${fechaISO}`);
  }
  const partes = PARTES_MX.formatToParts(instante);
  const valor = (tipo: Intl.DateTimeFormatPartTypes): number =>
    Number(partes.find((p) => p.type === tipo)?.value);
  return { anio: valor("year"), mes: valor("month"), dia: valor("day") };
}

/** Año y mes (en México) al que pertenece una fecha. */
export function mesDeFecha(fechaISO: string): AnioMes {
  const { anio, mes } = fechaLocal(fechaISO);
  return { anio, mes };
}

/** Clave ordenable "2026-10" para agrupar. */
export function claveMes({ anio, mes }: AnioMes): string {
  return `${anio}-${String(mes).padStart(2, "0")}`;
}

/** Clave ordenable "2026-10-23" del día en México. */
export function claveDia(fechaISO: string): string {
  const { anio, mes, dia } = fechaLocal(fechaISO);
  return `${anio}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}

/** Mes anterior (enero → diciembre del año anterior). */
export function mesAnterior({ anio, mes }: AnioMes): AnioMes {
  validarMes(mes);
  return mes === 1 ? { anio: anio - 1, mes: 12 } : { anio, mes: mes - 1 };
}

/** Desplaza un mes n posiciones (n negativo = hacia atrás). */
export function sumarMeses({ anio, mes }: AnioMes, n: number): AnioMes {
  validarMes(mes);
  const indice = anio * 12 + (mes - 1) + n;
  return { anio: Math.floor(indice / 12), mes: (indice % 12) + 1 };
}

/** Nombre del mes en español, en minúsculas. nombreMes(10) → "octubre". */
export function nombreMes(mes: number): string {
  validarMes(mes);
  return MESES[mes - 1] as string;
}

/** "octubre 2026" (para encabezados). */
export function nombrePeriodo({ anio, mes }: AnioMes): string {
  return `${nombreMes(mes)} ${anio}`;
}

/** "23 de octubre de 2026". */
export function formatoFechaLarga(fechaISO: string): string {
  const { anio, mes, dia } = fechaLocal(fechaISO);
  return `${dia} de ${nombreMes(mes)} de ${anio}`;
}

/** "23/10/2026" (como en la tabla de "Detalle de gastos"). */
export function formatoFechaCorta(fechaISO: string): string {
  const { anio, mes, dia } = fechaLocal(fechaISO);
  return `${String(dia).padStart(2, "0")}/${String(mes).padStart(2, "0")}/${anio}`;
}
