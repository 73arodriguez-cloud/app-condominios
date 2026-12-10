import { describe, expect, it } from "vitest";
import { type CuentaParaAlertas, type MontoMensual, calcularAlertas, gastosMensualesPorCuenta } from "./alertas";
import { aCentavos, aPesos, formatoPorcentaje } from "./dinero";
import type { MovimientoCalculo } from "./tipos";

const OFICINA: CuentaParaAlertas = { id: "c14", nombre: "GASTOS DE OFICINA (Telefono, Internet, Papeleria)", frecuencia: "mensual" };
const LUZ: CuentaParaAlertas = { id: "c08", nombre: "ENERGIA ELECTRICA LUMINARIAS Y AREAS COMUNES", frecuencia: "bimestral" };
const ALBERCA: CuentaParaAlertas = { id: "c18", nombre: "ALBERCA INSUMOS, MANTENIMIENTO, EQUIPOS", frecuencia: "eventual" };

function serie(anio: number, montos: Record<number, string>): MontoMensual[] {
  return Object.entries(montos).map(([mes, monto]) => ({ anio, mes: Number(mes), monto: aCentavos(monto) }));
}

// Historial ficticio de Gastos de oficina ene–sep 2026 con promedio exacto de 5,314.00.
const OFICINA_ENE_SEP = serie(2026, {
  1: "4,000",
  2: "5,000",
  3: "6,000",
  4: "5,500",
  5: "4,800",
  6: "6,200",
  7: "5,326",
  8: "5,000",
  9: "6,000",
});

describe("alerta mensual: Gastos de oficina octubre 2026 (CATALOGOS §4)", () => {
  it("12,445 contra promedio ene–sep ~5,314 → +134%, alerta", () => {
    const alertas = calcularAlertas({
      anio: 2026,
      mes: 10,
      cuentas: [OFICINA],
      gastos: { c14: [...OFICINA_ENE_SEP, ...serie(2026, { 10: "12,445.00" })] },
    });
    expect(alertas).toHaveLength(1);
    const a = alertas[0]!;
    expect(a.regla).toBe("promedio_mensual");
    expect(aPesos(a.monto)).toBe("12445.00");
    expect(aPesos(a.referencia)).toBe("5314.00");
    expect(a.mesesReferencia).toBe(9);
    expect(formatoPorcentaje(a.desviacion)).toBe("+134%");
    expect(a.mensaje).toContain("+134%");
    expect(a.mensaje).toContain("$12,445.00");
  });

  it("si los 10,000 de abogados se van a otra cuenta (2,445), ya no alerta", () => {
    const alertas = calcularAlertas({
      anio: 2026,
      mes: 10,
      cuentas: [OFICINA],
      gastos: { c14: [...OFICINA_ENE_SEP, ...serie(2026, { 10: "2,445.00" })] },
    });
    expect(alertas).toEqual([]);
  });

  it("el umbral es configurable", () => {
    const entrada = {
      anio: 2026,
      mes: 10,
      cuentas: [OFICINA],
      gastos: { c14: [...OFICINA_ENE_SEP, ...serie(2026, { 10: "12,445.00" })] },
    };
    expect(calcularAlertas({ ...entrada, umbral: 1.5 })).toEqual([]); // límite 13,285
    expect(calcularAlertas({ ...entrada, umbral: 1.3 })).toHaveLength(1); // límite 12,222.20
    expect(() => calcularAlertas({ ...entrada, umbral: -0.1 })).toThrow(RangeError);
  });

  it("exactamente en el límite no alerta; un centavo arriba sí", () => {
    const historial = serie(2025, { 10: "5,000", 11: "5,000", 12: "5,000" }).concat(
      serie(2026, { 1: "5,000", 2: "5,000", 3: "5,000", 4: "5,000", 5: "5,000", 6: "5,000", 7: "5,000", 8: "5,000", 9: "5,000" }),
    );
    const evaluar = (monto: string) =>
      calcularAlertas({ anio: 2026, mes: 10, cuentas: [OFICINA], gastos: { c14: [...historial, ...serie(2026, { 10: monto })] } });
    expect(evaluar("7,000.00")).toEqual([]);
    expect(evaluar("7,000.01")).toHaveLength(1);
  });

  it("usa solo los 12 meses anteriores (no el mes actual ni meses más viejos)", () => {
    const gastos = {
      c14: [
        ...serie(2025, { 9: "1,000,000" }), // 13 meses atrás: no cuenta
        ...serie(2025, { 10: "5,000", 11: "5,000", 12: "5,000" }),
        ...serie(2026, { 1: "5,000", 2: "5,000", 3: "5,000", 4: "5,000", 5: "5,000", 6: "5,000", 7: "5,000", 8: "5,000", 9: "5,000" }),
        ...serie(2026, { 10: "8,000" }),
      ],
    };
    const [a] = calcularAlertas({ anio: 2026, mes: 10, cuentas: [OFICINA], gastos });
    expect(a?.mesesReferencia).toBe(12);
    expect(aPesos(a!.referencia)).toBe("5000.00");
  });

  it("un mes sin gasto dentro del historial cuenta como $0 en cuentas mensuales", () => {
    // ene–sep con agosto en $0 (sin registro): promedio = 42,826 / 9 = 4,758.44
    const sinAgosto = OFICINA_ENE_SEP.filter((m) => m.mes !== 8);
    const [a] = calcularAlertas({
      anio: 2026,
      mes: 10,
      cuentas: [OFICINA],
      gastos: { c14: [...sinAgosto, ...serie(2026, { 10: "12,445.00" })] },
    });
    expect(a?.mesesReferencia).toBe(9);
    expect(aPesos(a!.referencia)).toBe("4758.44");
  });

  it("sin historial (0 meses de referencia) no alerta por promedio", () => {
    expect(
      calcularAlertas({ anio: 2026, mes: 1, cuentas: [OFICINA], gastos: { c14: serie(2026, { 1: "99,999" }) } }),
    ).toEqual([]);
  });
});

describe("alerta bimestral: solo cuentan los meses con cargo", () => {
  const historial = serie(2026, { 1: "20,000", 3: "22,000", 5: "21,000", 7: "23,000", 9: "24,000" }); // promedio 22,000

  it("cargo de 35,000 contra promedio de 22,000 de los 5 cargos anteriores → alerta", () => {
    const [a, ...resto] = calcularAlertas({
      anio: 2026,
      mes: 11,
      cuentas: [LUZ],
      gastos: { c08: [...historial, ...serie(2026, { 11: "35,000" })] },
    });
    expect(resto).toEqual([]);
    expect(a?.regla).toBe("promedio_bimestral");
    expect(a?.mesesReferencia).toBe(5);
    expect(aPesos(a!.referencia)).toBe("22000.00");
    expect(formatoPorcentaje(a!.desviacion)).toBe("+59%");
  });

  it("cargo de 30,000 no alerta (límite 30,800); contando meses sin cargo como $0 sí habría alertado", () => {
    expect(
      calcularAlertas({ anio: 2026, mes: 11, cuentas: [LUZ], gastos: { c08: [...historial, ...serie(2026, { 11: "30,000" })] } }),
    ).toEqual([]);
  });

  it("un mes sin cargo no genera alerta por promedio", () => {
    expect(calcularAlertas({ anio: 2026, mes: 10, cuentas: [LUZ], gastos: { c08: historial } })).toEqual([]);
  });
});

describe("alertas por presupuesto", () => {
  const presupuestoMensual = (monto: string): MontoMensual[] =>
    Array.from({ length: 12 }, (_, i) => ({ anio: 2026, mes: i + 1, monto: aCentavos(monto) }));

  it("eventual: no se compara contra promedio; alerta si el acumulado supera el presupuesto anual", () => {
    const alertas = calcularAlertas({
      anio: 2026,
      mes: 10,
      cuentas: [ALBERCA],
      gastos: { c18: serie(2026, { 2: "464", 6: "29,536", 10: "100,000" }) }, // acumulado 130,000
      presupuestos: { c18: presupuestoMensual("10,000") }, // anual 120,000; acumulado a oct 100,000
    });
    expect(alertas.map((a) => a.regla)).toEqual(["presupuesto_anual"]);
    expect(aPesos(alertas[0]!.monto)).toBe("130000.00");
    expect(aPesos(alertas[0]!.referencia)).toBe("120000.00");
  });

  it("eventual muy por encima: alerta por presupuesto anual y por presupuesto acumulado", () => {
    const alertas = calcularAlertas({
      anio: 2026,
      mes: 10,
      cuentas: [ALBERCA],
      gastos: { c18: serie(2026, { 10: "150,000" }) },
      presupuestos: { c18: presupuestoMensual("10,000") },
    });
    expect(alertas.map((a) => a.regla)).toEqual(["presupuesto_anual", "presupuesto_acumulado"]);
  });

  it("eventual sin presupuesto no alerta", () => {
    expect(
      calcularAlertas({ anio: 2026, mes: 10, cuentas: [ALBERCA], gastos: { c18: serie(2026, { 10: "278,000" }) } }),
    ).toEqual([]);
  });

  it("todas las cuentas: acumulado contra presupuesto acumulado × (1 + umbral)", () => {
    // Gastos de oficina ene–oct = 47,826 + 2,445 = 50,271; presupuesto acumulado = 40,000.
    const entrada = {
      anio: 2026,
      mes: 10,
      cuentas: [OFICINA],
      gastos: { c14: [...OFICINA_ENE_SEP, ...serie(2026, { 10: "2,445" })] },
      presupuestos: { c14: presupuestoMensual("4,000") },
    };
    expect(calcularAlertas(entrada)).toEqual([]); // límite 56,000
    const [a] = calcularAlertas({ ...entrada, umbral: 0.2 }); // límite 48,000
    expect(a?.regla).toBe("presupuesto_acumulado");
    expect(aPesos(a!.monto)).toBe("50271.00");
    expect(aPesos(a!.referencia)).toBe("40000.00");
  });
});

describe("gastosMensualesPorCuenta", () => {
  it("suma egresos clasificados por cuenta y mes en hora de México", () => {
    const base = { tipo: "egreso" as const, concepto_ingreso_id: null };
    const movimientos: MovimientoCalculo[] = [
      { ...base, id: "1", fecha: "2026-10-23", monto: 79800, cuenta_egreso_id: "c14" },
      { ...base, id: "2", fecha: "2026-11-01T05:30:00Z", monto: 79800, cuenta_egreso_id: "c14" },
      { ...base, id: "3", fecha: "2026-09-10", monto: 50000, cuenta_egreso_id: "c14" },
      { ...base, id: "4", fecha: "2026-10-10", monto: 1000, cuenta_egreso_id: null },
      { id: "5", fecha: "2026-10-10", tipo: "ingreso", monto: 1000, concepto_ingreso_id: "i01", cuenta_egreso_id: null },
    ];
    expect(gastosMensualesPorCuenta(movimientos)).toEqual({
      c14: [
        { anio: 2026, mes: 9, monto: 50000 },
        { anio: 2026, mes: 10, monto: 159600 },
      ],
    });
  });
});
