import { describe, expect, it } from "vitest";
import { ErrorMonto, aCentavos, aPesos, formatoMXN, formatoPorcentaje, sumarCentavos } from "./dinero";

describe("aCentavos", () => {
  it("1,717.4628 se guarda como 1,717.46 (CATALOGOS §4)", () => {
    expect(aCentavos("1717.4628")).toBe(171746);
    expect(aCentavos(1717.4628)).toBe(171746);
    expect(aPesos(aCentavos("1717.4628"))).toBe("1717.46");
  });

  it("redondea half up en el tercer decimal", () => {
    expect(aCentavos("0.005")).toBe(1);
    expect(aCentavos("0.004")).toBe(0);
    expect(aCentavos("2.675")).toBe(268); // en flotante 2.675 se redondea mal a 2.67
    expect(aCentavos(1.005)).toBe(101);
    expect(aCentavos("9.995")).toBe(1000);
  });

  it("acepta formato con signo de pesos y comas", () => {
    expect(aCentavos("$1,234.50")).toBe(123450);
    expect(aCentavos(" $ 430,000.00 ")).toBe(43000000);
    expect(aCentavos("743.5")).toBe(74350);
    expect(aCentavos("798")).toBe(79800);
    expect(aCentavos(".5")).toBe(50);
    expect(aCentavos(0)).toBe(0);
  });

  it("rechaza negativos salvo que se permitan", () => {
    expect(() => aCentavos("-500")).toThrow(ErrorMonto);
    expect(() => aCentavos(-1)).toThrow("no puede ser negativo");
    expect(() => aCentavos("(1,234.50)")).toThrow(ErrorMonto);
    expect(aCentavos("-1,234.50", { permitirNegativo: true })).toBe(-123450);
    expect(aCentavos("-0.005", { permitirNegativo: true })).toBe(-1);
  });

  it("rechaza textos que no son monto", () => {
    for (const malo of ["", "abc", "1.2.3", "12a", "1,23,4.5.6", ".", "NaN"]) {
      expect(() => aCentavos(malo)).toThrow(ErrorMonto);
    }
    expect(() => aCentavos(Number.NaN)).toThrow(ErrorMonto);
    expect(() => aCentavos(Number.POSITIVE_INFINITY)).toThrow(ErrorMonto);
  });

  it("respeta el máximo de numeric(14,2)", () => {
    expect(aCentavos("999,999,999,999.99")).toBe(99_999_999_999_999);
    expect(() => aCentavos("1000000000000")).toThrow("demasiado grande");
    expect(() => aCentavos("999999999999.995")).toThrow("demasiado grande");
  });
});

describe("aPesos", () => {
  it("convierte centavos a texto para Postgres", () => {
    expect(aPesos(171746)).toBe("1717.46");
    expect(aPesos(5)).toBe("0.05");
    expect(aPesos(0)).toBe("0.00");
    expect(aPesos(-123450)).toBe("-1234.50");
  });

  it("rechaza valores que no son centavos enteros", () => {
    expect(() => aPesos(1.5)).toThrow(ErrorMonto);
  });
});

describe("sumarCentavos", () => {
  it("Comisiones bancarias de octubre: 1,480.58 + 236.88 = 1,717.46", () => {
    expect(sumarCentavos([aCentavos("1,480.58"), aCentavos("236.88")])).toBe(aCentavos("1,717.46"));
  });

  it("Gastos de oficina de octubre: 399 + 450 + 10,000 + 798 + 798 = 12,445.00", () => {
    const total = sumarCentavos(["399", "450", "10,000.00", "798", "798"].map((v) => aCentavos(v)));
    expect(aPesos(total)).toBe("12445.00");
  });

  it("OTROS de octubre: 500 + 5,000 + 1,000 + 3,500 = 10,000.00", () => {
    const total = sumarCentavos(["500", "5,000.00", "1,000.00", "3,500.00"].map((v) => aCentavos(v)));
    expect(aPesos(total)).toBe("10000.00");
  });

  it("no acumula errores de flotante (0.1 + 0.2)", () => {
    expect(sumarCentavos([aCentavos(0.1), aCentavos(0.2)])).toBe(30);
    const muchos = Array.from({ length: 1000 }, () => aCentavos("0.01"));
    expect(sumarCentavos(muchos)).toBe(1000);
  });

  it("lista vacía = 0", () => {
    expect(sumarCentavos([])).toBe(0);
  });
});

describe("formatoMXN", () => {
  it("usa formato es-MX con signo de pesos", () => {
    expect(formatoMXN(171746)).toBe("$1,717.46");
    expect(formatoMXN(72168689)).toBe("$721,686.89");
    expect(formatoMXN(0)).toBe("$0.00");
    expect(formatoMXN(-1050)).toMatch(/^-\$10\.50$/);
  });
});

describe("formatoPorcentaje", () => {
  it("muestra la razón como porcentaje con signo", () => {
    expect(formatoPorcentaje(1.3419)).toBe("+134%");
    expect(formatoPorcentaje(0)).toBe("0%");
    expect(formatoPorcentaje(-0.25)).toBe("-25%");
  });
});
