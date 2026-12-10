import { describe, expect, it } from "vitest";
import {
  claveDia,
  formatoFechaCorta,
  formatoFechaLarga,
  mesAnterior,
  mesDeFecha,
  nombreMes,
  nombrePeriodo,
  sumarMeses,
} from "./fechas";

describe("mesDeFecha (zona America/Mexico_City)", () => {
  it("fecha simple de Postgres", () => {
    expect(mesDeFecha("2026-10-23")).toEqual({ anio: 2026, mes: 10 });
  });

  it("31/10 a las 23:30 hora de México cuenta en octubre (aunque en UTC ya sea noviembre)", () => {
    expect(mesDeFecha("2026-11-01T05:30:00Z")).toEqual({ anio: 2026, mes: 10 });
    expect(mesDeFecha("2026-10-31T23:30:00-06:00")).toEqual({ anio: 2026, mes: 10 });
    expect(mesDeFecha("2026-11-01 05:30:00+00")).toEqual({ anio: 2026, mes: 10 });
    expect(mesDeFecha("2026-10-31T23:30")).toEqual({ anio: 2026, mes: 10 });
    expect(claveDia("2026-11-01T05:30:00Z")).toBe("2026-10-31");
  });

  it("1/11 a las 00:30 hora de México ya es noviembre", () => {
    expect(mesDeFecha("2026-11-01T06:30:00Z")).toEqual({ anio: 2026, mes: 11 });
  });

  it("rechaza fechas inválidas", () => {
    expect(() => mesDeFecha("no es fecha")).toThrow(RangeError);
    expect(() => mesDeFecha("2026-13-01")).toThrow(RangeError);
  });
});

describe("nombres y formatos en español", () => {
  it("nombreMes", () => {
    expect(nombreMes(1)).toBe("enero");
    expect(nombreMes(10)).toBe("octubre");
    expect(nombreMes(12)).toBe("diciembre");
    expect(() => nombreMes(0)).toThrow(RangeError);
  });

  it("formato largo y corto", () => {
    expect(formatoFechaLarga("2026-10-23")).toBe("23 de octubre de 2026");
    expect(formatoFechaLarga("2026-10-01")).toBe("1 de octubre de 2026");
    expect(formatoFechaCorta("2026-10-23")).toBe("23/10/2026");
    expect(nombrePeriodo({ anio: 2026, mes: 10 })).toBe("octubre 2026");
  });

  it("aritmética de meses", () => {
    expect(mesAnterior({ anio: 2026, mes: 1 })).toEqual({ anio: 2025, mes: 12 });
    expect(mesAnterior({ anio: 2026, mes: 10 })).toEqual({ anio: 2026, mes: 9 });
    expect(sumarMeses({ anio: 2026, mes: 10 }, -12)).toEqual({ anio: 2025, mes: 10 });
    expect(sumarMeses({ anio: 2026, mes: 11 }, 3)).toEqual({ anio: 2027, mes: 2 });
  });
});
