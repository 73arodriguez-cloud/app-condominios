import { describe, expect, it } from "vitest";
import { aCentavos, aPesos } from "./dinero";
import {
  ETIQUETA_CUENTA_NO_ENCONTRADA,
  ETIQUETA_SIN_CLASIFICAR,
  ETIQUETA_SIN_CONCEPTO,
  estadoResultadosAcumulado,
  estadoResultadosMensual,
} from "./estado-resultados";
import type { ElementoCatalogo, MovimientoCalculo } from "./tipos";

// Catálogo de docs/CATALOGOS.md §1 y §2 (ids ficticios c01…c26, i01…i11).
const NOMBRES_CUENTAS = [
  "ADMINISTRACION",
  "VIGILANCIA",
  "SERVICIO JARDINERIA, LIMPIEZA Y MANTENIMIENTO",
  "REC. BASURA",
  "PODA ARBOLES Y PALMERAS - PLANTAS ORNATO",
  "POZO ENERGIA, PERMISOS, MANTENIMIENTO",
  "PLANTA TRATADORA ENERGIA, PERMISOS, MANTTO",
  "ENERGIA ELECTRICA LUMINARIAS Y AREAS COMUNES",
  "LUZ CASA CLUB Y CASETA",
  "CAJA CHICA",
  "SISTEMA CONTROL DE ACCESO / TAGS / QR",
  "CERCO ELECTRICO MANTENIMIENTO",
  "CAMARAS DE VIGILANCIA INSTALACION Y MANTO",
  "GASTOS DE OFICINA (Telefono, Internet, Papeleria)",
  "MANTENIMIENTO GENERAL EQUIPO E INSTALACIONES",
  "PINTURA DE INSTALACIONES",
  "MANTO SISTEMA RIEGO, FERTILIZANTES Y PLAGAS",
  "ALBERCA INSUMOS, MANTENIMIENTO, EQUIPOS",
  "MATERIALES, EQUIPO Y HERRAMIENTAS VARIAS",
  "PROYECTOS 1",
  "MANTO SISTEMA ELECTRICO Y LUMINARIAS",
  "CASA CLUB MANTO, MOBILIARIO, EQUIPO, DECORACION",
  "OTROS",
  "PROYECTOS 2",
  "COMISIONES BANCARIAS",
  "IMPUESTOS SAT",
];
const id2 = (n: number) => String(n).padStart(2, "0");
// Se pasan desordenados a propósito: el estado debe respetar `orden`.
const CUENTAS: ElementoCatalogo[] = NOMBRES_CUENTAS.map((nombre, i) => ({
  id: `c${id2(i + 1)}`,
  nombre,
  orden: i + 1,
})).reverse();
const CONCEPTOS: ElementoCatalogo[] = [
  "Cuotas de mantenimiento",
  "Cuotas adelantadas",
  "Cuotas extraordinarias",
  "Recuperación de cartera de morosidad",
  "Renta de arbolada (áreas comunes)",
  "Depósitos de reservación arbolada",
  "Tags",
  "Multas",
  "Reparación de daños",
  "Depósito en garantía construcciones",
  "Otros ingresos",
].map((nombre, i) => ({ id: `i${id2(i + 1)}`, nombre, orden: i + 1 }));

let secuencia = 0;
function egreso(dia: number, monto: string, cuenta: number | null, mes = 10): MovimientoCalculo {
  secuencia += 1;
  return {
    id: `e${secuencia}`,
    fecha: `2026-${id2(mes)}-${id2(dia)}`,
    tipo: "egreso",
    monto: aCentavos(monto),
    concepto_ingreso_id: null,
    cuenta_egreso_id: cuenta === null ? null : `c${id2(cuenta)}`,
    descripcion: "Egreso de prueba",
  };
}
function ingreso(fecha: string, monto: string, concepto: number | null): MovimientoCalculo {
  secuencia += 1;
  return {
    id: `i${secuencia}`,
    fecha,
    tipo: "ingreso",
    monto: aCentavos(monto),
    concepto_ingreso_id: concepto === null ? null : `i${id2(concepto)}`,
    cuenta_egreso_id: null,
    descripcion: "Ingreso de prueba",
  };
}

// Montos, fechas y cuentas de los egresos de octubre 2026 (sin descripciones reales).
const EGRESOS_OCTUBRE: MovimientoCalculo[] = [
  egreso(1, "1,480.58", 25),
  egreso(1, "236.88", 25),
  egreso(1, "464", 18),
  egreso(5, "500", 23),
  egreso(5, "19,219.19", 4),
  egreso(5, "743.5", 19),
  egreso(7, "28,579.48", 1),
  egreso(7, "29,000.00", 3),
  egreso(7, "52,082.32", 2),
  egreso(8, "4,060.00", 15),
  egreso(8, "45,283.37", 6),
  egreso(9, "7,540.00", 15),
  egreso(12, "450", 11),
  egreso(13, "29,000.00", 3),
  egreso(13, "52,028.32", 2),
  egreso(13, "980", 19),
  egreso(14, "399", 14),
  egreso(14, "5,000.00", 23),
  egreso(14, "1,000.00", 23),
  egreso(19, "522", 15),
  egreso(20, "3,500.00", 23),
  egreso(20, "5,162.00", 15),
  egreso(20, "450", 14),
  egreso(21, "10,000.00", 14),
  egreso(23, "798", 14),
  egreso(23, "798", 14),
  egreso(27, "14,284.00", 7),
  egreso(27, "28,579.48", 1),
  egreso(27, "29,000.00", 3),
  egreso(27, "51,974.32", 2),
  egreso(30, "1,350.00", 15),
  egreso(31, "430,000.00", 2),
];
// Total de ingresos del resumen (no se conoce el desglose por concepto: va en uno solo).
const INGRESOS_OCTUBRE = [ingreso("2026-10-15", "434,003.51", 1)];

function montoDe(renglones: { id: string | null; monto: number }[], id: string | null): string {
  const r = renglones.find((x) => x.id === id);
  if (!r) throw new Error(`No existe el renglón ${String(id)}`);
  return aPesos(r.monto);
}

describe("estadoResultadosMensual: octubre 2026", () => {
  const estado = estadoResultadosMensual({
    anio: 2026,
    mes: 10,
    saldoInicial: aCentavos("712,147.82"),
    movimientos: [...EGRESOS_OCTUBRE, ...INGRESOS_OCTUBRE],
    conceptosIngreso: CONCEPTOS,
    cuentasEgreso: CUENTAS,
  });

  it("totales cuadran con el resumen del PDF", () => {
    expect(aPesos(estado.totalIngresos)).toBe("434003.51");
    expect(aPesos(estado.totalEgresos)).toBe("854464.44");
    expect(aPesos(estado.saldoFinal)).toBe("291686.89");
  });

  it("casos de CATALOGOS §4 por cuenta", () => {
    expect(montoDe(estado.egresos, "c25")).toBe("1717.46"); // Comisiones bancarias
    expect(montoDe(estado.egresos, "c14")).toBe("12445.00"); // Gastos de oficina
    expect(montoDe(estado.egresos, "c23")).toBe("10000.00"); // OTROS
  });

  it("otras cuentas de octubre", () => {
    expect(montoDe(estado.egresos, "c01")).toBe("57158.96");
    expect(montoDe(estado.egresos, "c02")).toBe("586084.96");
    expect(montoDe(estado.egresos, "c03")).toBe("87000.00");
    expect(montoDe(estado.egresos, "c15")).toBe("18634.00");
    expect(montoDe(estado.egresos, "c19")).toBe("1723.50");
    expect(montoDe(estado.egresos, "c12")).toBe("0.00");
  });

  it("respeta el orden del catálogo e incluye las cuentas en $0", () => {
    expect(estado.egresos.map((r) => r.nombre)).toEqual(NOMBRES_CUENTAS);
    expect(estado.ingresos).toHaveLength(11);
    expect(estado.ingresos[0]?.nombre).toBe("Cuotas de mantenimiento");
  });

  it("no agrega 'Sin clasificar' si todo está clasificado", () => {
    expect(estado.egresos.some((r) => r.id === null)).toBe(false);
    expect(estado.ingresos.some((r) => r.id === null)).toBe(false);
  });
});

describe("estadoResultadosMensual: casos borde", () => {
  it("agrega 'Sin concepto' y 'Sin clasificar' al final y los suma en los totales", () => {
    const estado = estadoResultadosMensual({
      anio: 2026,
      mes: 10,
      saldoInicial: 0,
      movimientos: [egreso(3, "100", null), egreso(3, "50", 14), ingreso("2026-10-03", "300", null)],
      conceptosIngreso: CONCEPTOS,
      cuentasEgreso: CUENTAS,
    });
    const ultimoEgreso = estado.egresos[estado.egresos.length - 1];
    const ultimoIngreso = estado.ingresos[estado.ingresos.length - 1];
    expect(ultimoEgreso).toEqual({ id: null, nombre: ETIQUETA_SIN_CLASIFICAR, monto: 10000 });
    expect(ultimoIngreso).toEqual({ id: null, nombre: ETIQUETA_SIN_CONCEPTO, monto: 30000 });
    expect(estado.totalEgresos).toBe(15000);
    expect(estado.saldoFinal).toBe(15000);
  });

  it("una cuenta que no viene en el catálogo no se pierde", () => {
    const mov: MovimientoCalculo = { ...egreso(3, "75", 14), cuenta_egreso_id: "cuenta-desactivada" };
    const estado = estadoResultadosMensual({
      anio: 2026,
      mes: 10,
      saldoInicial: 0,
      movimientos: [mov],
      conceptosIngreso: CONCEPTOS,
      cuentasEgreso: CUENTAS,
    });
    expect(estado.egresos).toContainEqual({ id: "cuenta-desactivada", nombre: ETIQUETA_CUENTA_NO_ENCONTRADA, monto: 7500 });
    expect(estado.totalEgresos).toBe(7500);
  });

  it("movimiento del 31/10 a las 23:30 hora de México cuenta en octubre, no en noviembre", () => {
    const tarde: MovimientoCalculo = { ...egreso(31, "200", 14), fecha: "2026-11-01T05:30:00Z" };
    const base = { saldoInicial: 0, movimientos: [tarde], conceptosIngreso: CONCEPTOS, cuentasEgreso: CUENTAS };
    expect(estadoResultadosMensual({ ...base, anio: 2026, mes: 10 }).totalEgresos).toBe(20000);
    expect(estadoResultadosMensual({ ...base, anio: 2026, mes: 11 }).totalEgresos).toBe(0);
  });

  it("mes sin movimientos: totales en 0 y saldo final = saldo inicial", () => {
    const estado = estadoResultadosMensual({
      anio: 2026,
      mes: 11,
      saldoInicial: aCentavos("291,686.89"),
      movimientos: EGRESOS_OCTUBRE,
      conceptosIngreso: CONCEPTOS,
      cuentasEgreso: CUENTAS,
    });
    expect(estado.totalIngresos).toBe(0);
    expect(estado.totalEgresos).toBe(0);
    expect(estado.saldoFinal).toBe(aCentavos("291,686.89"));
    expect(estado.egresos).toHaveLength(26);
  });

  it("rechaza montos no positivos o con decimales", () => {
    const base = { anio: 2026, mes: 10, saldoInicial: 0, conceptosIngreso: CONCEPTOS, cuentasEgreso: CUENTAS };
    expect(() => estadoResultadosMensual({ ...base, movimientos: [{ ...egreso(1, "1", 14), monto: -100 }] })).toThrow(
      RangeError,
    );
    expect(() => estadoResultadosMensual({ ...base, movimientos: [{ ...egreso(1, "1", 14), monto: 0 }] })).toThrow(
      RangeError,
    );
    expect(() => estadoResultadosMensual({ ...base, movimientos: [{ ...egreso(1, "1", 14), monto: 10.5 }] })).toThrow(
      RangeError,
    );
  });
});

describe("estadoResultadosAcumulado", () => {
  const movimientos: MovimientoCalculo[] = [
    ingreso("2026-08-05", "1,000.00", 1),
    egreso(10, "300", 14, 8),
    // septiembre sin movimientos
    ingreso("2026-10-05", "2,000.00", 2),
    egreso(10, "500", 14, 10),
    egreso(11, "100", null, 10),
    // fuera del rango: no deben contar
    egreso(1, "9,999.00", 14, 7),
    egreso(1, "9,999.00", 14, 11),
  ];
  const acumulado = estadoResultadosAcumulado({
    anio: 2026,
    desdeMes: 8,
    hastaMes: 10,
    saldoInicial: aCentavos("10,000.00"),
    movimientos,
    conceptosIngreso: CONCEPTOS,
    cuentasEgreso: CUENTAS,
  });

  it("columnas por mes y saldos encadenados", () => {
    expect(acumulado.meses).toEqual([8, 9, 10]);
    expect(acumulado.saldoInicial.porMes.map(aPesos)).toEqual(["10000.00", "10700.00", "10700.00"]);
    expect(acumulado.saldoFinal.porMes.map(aPesos)).toEqual(["10700.00", "10700.00", "12100.00"]);
    expect(aPesos(acumulado.saldoInicial.total)).toBe("10000.00");
    expect(aPesos(acumulado.saldoFinal.total)).toBe("12100.00");
  });

  it("totales del año", () => {
    expect(aPesos(acumulado.totalIngresos.total)).toBe("3000.00");
    expect(aPesos(acumulado.totalEgresos.total)).toBe("900.00");
    expect(acumulado.totalEgresos.porMes.map(aPesos)).toEqual(["300.00", "0.00", "600.00"]);
  });

  it("renglones por cuenta con columna total y 'Sin clasificar' aunque solo aparezca en un mes", () => {
    const oficina = acumulado.egresos.find((r) => r.id === "c14");
    expect(oficina?.porMes.map(aPesos)).toEqual(["300.00", "0.00", "500.00"]);
    expect(oficina && aPesos(oficina.total)).toBe("800.00");
    const sinClasificar = acumulado.egresos[acumulado.egresos.length - 1];
    expect(sinClasificar?.id).toBeNull();
    expect(sinClasificar?.porMes.map(aPesos)).toEqual(["0.00", "0.00", "100.00"]);
    expect(acumulado.egresos).toHaveLength(27);
  });

  it("saldo final acumulado = saldo inicial + ingresos − egresos del año", () => {
    expect(acumulado.saldoFinal.total).toBe(
      acumulado.saldoInicial.total + acumulado.totalIngresos.total - acumulado.totalEgresos.total,
    );
  });

  it("rechaza rangos inválidos", () => {
    const base = { anio: 2026, saldoInicial: 0, movimientos: [], conceptosIngreso: CONCEPTOS, cuentasEgreso: CUENTAS };
    expect(() => estadoResultadosAcumulado({ ...base, desdeMes: 5, hastaMes: 4 })).toThrow(RangeError);
    expect(() => estadoResultadosAcumulado({ ...base, hastaMes: 13 })).toThrow(RangeError);
  });
});
