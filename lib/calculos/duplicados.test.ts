import { describe, expect, it } from "vitest";
import { aCentavos } from "./dinero";
import { descripcionesParecidas, detectarPosiblesDuplicados, normalizarDescripcion } from "./duplicados";
import type { MovimientoCalculo } from "./tipos";

function mov(id: string, fecha: string, monto: string, descripcion: string, extra: Partial<MovimientoCalculo> = {}): MovimientoCalculo {
  return {
    id,
    fecha,
    tipo: "egreso",
    monto: aCentavos(monto),
    concepto_ingreso_id: null,
    cuenta_egreso_id: "c14",
    descripcion,
    ...extra,
  };
}

describe("normalizarDescripcion y parecido", () => {
  it("quita acentos, mayúsculas, signos y espacios dobles", () => {
    expect(normalizarDescripcion("  Teléfono   TELMEX - Octubre ")).toBe("telefono telmex octubre");
    expect(normalizarDescripcion(null)).toBe("");
  });

  it("una contiene a la otra o similitud ≥ 0.8", () => {
    expect(descripcionesParecidas("Telmex", "TELMEX")).toBe(true);
    expect(descripcionesParecidas("Telmex", "Pago Telmex octubre")).toBe(true);
    expect(descripcionesParecidas("Pago de internet", "Pago de internte")).toBe(true);
    expect(descripcionesParecidas("Telmex", "Garrafones de agua")).toBe(false);
  });
});

describe("detectarPosiblesDuplicados", () => {
  it("Telmex 798.00 dos veces el 23/10/2026 (CATALOGOS §4)", () => {
    const movimientos = [
      mov("a", "2026-10-14", "399", "Telmex"),
      mov("b", "2026-10-20", "450", "Garrafones de agua"),
      mov("c", "2026-10-23", "798", "Telmex"),
      mov("d", "2026-10-23", "798.00", "TELMEX"),
    ];
    expect(detectarPosiblesDuplicados(movimientos)).toEqual([["c", "d"]]);
  });

  it("no marca si cambia la fecha, el monto o la descripción", () => {
    expect(
      detectarPosiblesDuplicados([mov("a", "2026-10-23", "798", "Telmex"), mov("b", "2026-10-24", "798", "Telmex")]),
    ).toEqual([]);
    expect(
      detectarPosiblesDuplicados([mov("a", "2026-10-23", "798", "Telmex"), mov("b", "2026-10-23", "798.01", "Telmex")]),
    ).toEqual([]);
    expect(
      detectarPosiblesDuplicados([
        mov("a", "2026-10-07", "29,000.00", "Pago de jardinería"),
        mov("b", "2026-10-07", "29,000.00", "Compra de bomba para alberca"),
      ]),
    ).toEqual([]);
  });

  it("ignora los que ya se revisaron como 'Es correcto'", () => {
    const movimientos = [
      mov("c", "2026-10-23", "798", "Telmex", { revisado_duplicado: true }),
      mov("d", "2026-10-23", "798", "Telmex"),
    ];
    expect(detectarPosiblesDuplicados(movimientos)).toEqual([]);
  });

  it("compara el día en hora de México", () => {
    const movimientos = [
      mov("a", "2026-10-31", "500", "Servicio de prueba"),
      mov("b", "2026-11-01T05:30:00Z", "500", "Servicio de prueba"),
    ];
    expect(detectarPosiblesDuplicados(movimientos)).toEqual([["a", "b"]]);
  });

  it("agrupa tres repetidos en un solo grupo y ordena los grupos por fecha", () => {
    const movimientos = [
      mov("x1", "2026-10-23", "100", "Papelería"),
      mov("x2", "2026-10-23", "100", "papeleria"),
      mov("x3", "2026-10-23", "100", "Papeleria oficina"),
      mov("y1", "2026-10-05", "50", "Agua"),
      mov("y2", "2026-10-05", "50", "Agua"),
    ];
    expect(detectarPosiblesDuplicados(movimientos)).toEqual([
      ["y1", "y2"],
      ["x1", "x2", "x3"],
    ]);
  });

  it("lista vacía", () => {
    expect(detectarPosiblesDuplicados([])).toEqual([]);
  });
});
