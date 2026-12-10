import { describe, expect, it } from "vitest";
import { aCentavos, aPesos, formatoMXN } from "./dinero";
import { diferenciaConciliacion, encadenarSaldos, saldoFinal } from "./saldo";

// Totales del resumen de "Detalle de gastos - octubre 2026" (solo montos agregados).
const SALDO_INICIAL_OCT = aCentavos("712,147.82");
const INGRESOS_OCT = aCentavos("434,003.51");
const EGRESOS_OCT = aCentavos("854,464.44");
// Partida de egresos de octubre descrita como "retención" para un pago futuro.
const PARTIDA_RETENCION_OCT = aCentavos("430,000.00");

describe("saldoFinal", () => {
  it("saldo inicial + ingresos − egresos", () => {
    expect(saldoFinal(10000, [500, 250], [1000])).toBe(9750);
    expect(saldoFinal(0, [], [])).toBe(0);
  });

  it("octubre 2026 con los totales del resumen del PDF: 712,147.82 + 434,003.51 − 854,464.44 = 291,686.89", () => {
    const final = saldoFinal(SALDO_INICIAL_OCT, [INGRESOS_OCT], [EGRESOS_OCT]);
    expect(aPesos(final)).toBe("291686.89");
    expect(formatoMXN(final)).toBe("$291,686.89");
  });

  // PENDIENTE DE CONFIRMAR CON ALEJANDRO: el plan de etapas pide 721,686.89, que es
  // exactamente el saldo del PDF + 430,000.00 (la partida de "retención"). Es decir,
  // 721,686.89 solo sale si esa partida NO se cuenta como egreso.
  it("octubre 2026 = 721,686.89 solo si la partida de 430,000.00 no se resta como egreso", () => {
    const final = saldoFinal(SALDO_INICIAL_OCT, [INGRESOS_OCT], [EGRESOS_OCT - PARTIDA_RETENCION_OCT]);
    expect(aPesos(final)).toBe("721686.89");
    expect(formatoMXN(final)).toBe("$721,686.89");
  });

  it("un mes sin movimientos conserva el saldo", () => {
    expect(saldoFinal(SALDO_INICIAL_OCT, [], [])).toBe(SALDO_INICIAL_OCT);
  });

  it("el saldo puede quedar negativo (no se oculta)", () => {
    expect(saldoFinal(100, [], [250])).toBe(-150);
  });
});

describe("diferenciaConciliacion", () => {
  it("cero cuando cuadra con el banco", () => {
    expect(diferenciaConciliacion(29168689, 29168689)).toBe(0);
  });

  it("positiva si la app tiene más que el banco, negativa si tiene menos", () => {
    expect(diferenciaConciliacion(29168689, 29088889)).toBe(79800);
    expect(diferenciaConciliacion(29088889, 29168689)).toBe(-79800);
  });
});

describe("encadenarSaldos", () => {
  it("el saldo inicial de cada mes es el saldo final del anterior", () => {
    const meses = encadenarSaldos(100000, [
      { ingresos: [50000], egresos: [30000] },
      { ingresos: [], egresos: [] },
      { ingresos: [10000, 5000], egresos: [200000] },
    ]);
    expect(meses.map((m) => m.saldoInicial)).toEqual([100000, 120000, 120000]);
    expect(meses.map((m) => m.saldoFinal)).toEqual([120000, 120000, -65000]);
    expect(meses[2]?.totalIngresos).toBe(15000);
  });
});
