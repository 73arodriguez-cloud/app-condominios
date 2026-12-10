/**
 * Dinero en centavos enteros.
 *
 * Regla del proyecto: ningún monto se suma como flotante. Todo entra por
 * `aCentavos` (texto de un formulario, valor `numeric` de Postgres, celda de
 * Excel) y sale por `aPesos` (para guardar en Postgres) o `formatoMXN` (para
 * mostrar). Este es el ÚNICO lugar donde se convierte entre pesos y centavos.
 */

/** Monto en centavos enteros (ej. $1,717.46 = 171746). */
export type Centavos = number;

/** Máximo que cabe en `numeric(14,2)`: 999,999,999,999.99 pesos. */
export const MAX_CENTAVOS: Centavos = 99_999_999_999_999;

export interface OpcionesACentavos {
  /**
   * Por defecto los montos negativos se rechazan (un movimiento siempre es > 0;
   * el tipo ingreso/egreso da el signo). Activar solo para saldos capturados
   * a mano que, en teoría, podrían ser negativos.
   */
  permitirNegativo?: boolean;
}

/** Error de captura de monto con mensaje en español listo para mostrar. */
export class ErrorMonto extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = "ErrorMonto";
  }
}

function textoDeNumero(valor: number): string {
  if (!Number.isFinite(valor)) {
    throw new ErrorMonto("El monto no es un número válido.");
  }
  const texto = String(valor);
  // String() usa notación científica para valores muy chicos o muy grandes.
  if (/e/i.test(texto)) {
    return valor.toFixed(20).replace(/0+$/, "").replace(/\.$/, "");
  }
  return texto;
}

/**
 * Convierte un monto a centavos enteros, redondeando a 2 decimales con
 * "half up" (la mitad se aleja del cero, igual que `round()` de Postgres
 * sobre `numeric`).
 *
 * Acepta: 1717.4628, "1717.4628", "$1,234.50", " 1 234.50 ", "-500" (solo con
 * `permitirNegativo`). El separador decimal es el punto (formato es-MX); las
 * comas se toman como separador de miles.
 *
 * @throws ErrorMonto si el texto no es un monto, es negativo sin permiso o
 *   excede el máximo de `numeric(14,2)`.
 */
export function aCentavos(valor: string | number, opciones: OpcionesACentavos = {}): Centavos {
  const crudo = typeof valor === "number" ? textoDeNumero(valor) : valor;
  let texto = crudo.trim().replace(/[\s$,]/g, "").replace(/^MXN/i, "").replace(/MXN$/i, "");

  // Negativo escrito como "(1,234.50)" (formato contable) o con signo.
  let negativo = false;
  if (/^\(.*\)$/.test(texto)) {
    negativo = true;
    texto = texto.slice(1, -1);
  }
  if (texto.startsWith("-")) {
    negativo = !negativo;
    texto = texto.slice(1);
  } else if (texto.startsWith("+")) {
    texto = texto.slice(1);
  }

  const partes = /^(\d*)(?:\.(\d*))?$/.exec(texto);
  if (texto === "" || texto === "." || partes === null) {
    throw new ErrorMonto(`"${crudo}" no es un monto válido. Ejemplo correcto: 1,234.50`);
  }

  const entero = (partes[1] ?? "").replace(/^0+(?=\d)/, "") || "0";
  const decimales = partes[2] ?? "";
  if (entero.length > 12) {
    throw new ErrorMonto("El monto es demasiado grande.");
  }

  const dosDecimales = (decimales + "00").slice(0, 2);
  const tercerDigito = decimales.length > 2 ? Number(decimales[2]) : 0;
  let centavos = Number(entero) * 100 + Number(dosDecimales);
  if (tercerDigito >= 5) centavos += 1;

  if (centavos > MAX_CENTAVOS) {
    throw new ErrorMonto("El monto es demasiado grande.");
  }
  if (negativo && centavos !== 0) {
    if (!opciones.permitirNegativo) {
      throw new ErrorMonto("El monto no puede ser negativo.");
    }
    return -centavos;
  }
  return centavos;
}

/** Verifica que un valor sea un número entero de centavos utilizable. */
export function esCentavos(valor: unknown): valor is Centavos {
  return typeof valor === "number" && Number.isSafeInteger(valor);
}

function asegurarCentavos(valor: number, contexto: string): void {
  if (!esCentavos(valor)) {
    throw new ErrorMonto(`${contexto}: se esperaba un monto en centavos enteros y llegó ${String(valor)}.`);
  }
}

/** Centavos → texto para Postgres `numeric(14,2)`. Ej. 171746 → "1717.46". */
export function aPesos(centavos: Centavos): string {
  asegurarCentavos(centavos, "aPesos");
  const signo = centavos < 0 ? "-" : "";
  const abs = Math.abs(centavos);
  const entero = Math.floor(abs / 100);
  const resto = abs % 100;
  return `${signo}${entero}.${String(resto).padStart(2, "0")}`;
}

const FORMATO_MXN = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
});

/** Formato de moneda para mostrar. Ej. 171746 → "$1,717.46". */
export function formatoMXN(centavos: Centavos): string {
  asegurarCentavos(centavos, "formatoMXN");
  // Dividir entre 100 solo para mostrar: el resultado nunca se vuelve a sumar.
  return FORMATO_MXN.format(centavos / 100);
}

/** Suma exacta de montos en centavos. */
export function sumarCentavos(valores: readonly Centavos[]): Centavos {
  let total = 0;
  for (const v of valores) {
    asegurarCentavos(v, "sumarCentavos");
    total += v;
  }
  if (!Number.isSafeInteger(total)) {
    throw new ErrorMonto("La suma excede el máximo representable.");
  }
  return total;
}

/**
 * Desviación expresada como razón (0.40 = 40%) para mostrar como "+134%".
 * Se redondea solo aquí, al mostrar.
 */
export function formatoPorcentaje(razon: number): string {
  const entero = Math.round(razon * 100);
  const signo = entero > 0 ? "+" : "";
  return `${signo}${entero}%`;
}
