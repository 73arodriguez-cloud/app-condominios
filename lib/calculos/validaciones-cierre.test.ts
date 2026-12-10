import { describe, expect, it } from "vitest";
import { aCentavos } from "./dinero";
import type { MovimientoCalculo } from "./tipos";
import { validarEnvioARevision } from "./validaciones-cierre";

function egreso(id: string, fecha: string, monto: string, extra: Partial<MovimientoCalculo> = {}): MovimientoCalculo {
  return {
    id,
    fecha,
    tipo: "egreso",
    monto: aCentavos(monto),
    concepto_ingreso_id: null,
    cuenta_egreso_id: "c14",
    descripcion: `Egreso ${id}`,
    ...extra,
  };
}
function ingreso(id: string, monto: string, extra: Partial<MovimientoCalculo> = {}): MovimientoCalculo {
  return {
    id,
    fecha: "2026-10-05",
    tipo: "ingreso",
    monto: aCentavos(monto),
    concepto_ingreso_id: "i01",
    cuenta_egreso_id: null,
    descripcion: `Ingreso ${id}`,
    ...extra,
  };
}

const SALDO_INICIAL = aCentavos("10,000.00");

describe("validarEnvioARevision", () => {
  it("todo en orden: sin bloqueos ni advertencias", () => {
    const r = validarEnvioARevision({
      movimientos: [ingreso("i1", "2,000.00"), egreso("e1", "2026-10-07", "500")],
      saldoInicial: SALDO_INICIAL,
      saldoBancoCierre: aCentavos("11,500.00"),
      comprobantesPorMovimiento: { e1: 1 },
    });
    expect(r.puedeEnviar).toBe(true);
    expect(r.bloqueos).toEqual([]);
    expect(r.advertencias).toEqual([]);
    expect(r.detalle.diferencia).toBe(0);
  });

  it("bloquea por movimientos sin clasificar (ingresos y egresos)", () => {
    const r = validarEnvioARevision({
      movimientos: [ingreso("i1", "100", { concepto_ingreso_id: null }), egreso("e1", "2026-10-07", "100", { cuenta_egreso_id: null })],
      saldoInicial: SALDO_INICIAL,
      saldoBancoCierre: SALDO_INICIAL,
      comprobantesPorMovimiento: { e1: 1 },
    });
    expect(r.puedeEnviar).toBe(false);
    expect(r.detalle.movimientosSinClasificar).toEqual(["i1", "e1"]);
    expect(r.bloqueos).toContain(
      "Hay 2 movimientos sin clasificar. Asigna una cuenta o concepto a cada uno antes de enviar a revisión.",
    );
  });

  it("bloquea si no se capturó el saldo del banco", () => {
    const r = validarEnvioARevision({
      movimientos: [],
      saldoInicial: SALDO_INICIAL,
      saldoBancoCierre: null,
      comprobantesPorMovimiento: {},
    });
    expect(r.puedeEnviar).toBe(false);
    expect(r.bloqueos).toEqual(["Falta capturar el saldo del estado de cuenta al cierre del mes."]);
    expect(r.detalle.diferencia).toBeNull();
  });

  it("bloquea si la conciliación no da $0.00 e indica la diferencia", () => {
    const r = validarEnvioARevision({
      movimientos: [egreso("e1", "2026-10-23", "798", { justificacion_sin_comprobante: "Pago en línea" })],
      saldoInicial: SALDO_INICIAL,
      saldoBancoCierre: aCentavos("8,404.00"),
      comprobantesPorMovimiento: {},
    });
    expect(r.puedeEnviar).toBe(false);
    expect(r.detalle.saldoCalculado).toBe(aCentavos("9,202.00"));
    expect(r.detalle.diferencia).toBe(aCentavos("798.00"));
    expect(r.bloqueos).toEqual([
      "El saldo calculado ($9,202.00) no coincide con el saldo del estado de cuenta ($8,404.00). Diferencia: $798.00.",
    ]);
  });

  it("advierte (sin bloquear) por egresos sin comprobante y sin justificación", () => {
    const r = validarEnvioARevision({
      movimientos: [
        egreso("e1", "2026-10-07", "100"),
        egreso("e2", "2026-10-08", "200", { justificacion_sin_comprobante: "   " }),
        egreso("e3", "2026-10-09", "300", { justificacion_sin_comprobante: "Comisión cobrada por el banco" }),
        egreso("e4", "2026-10-10", "400"),
      ],
      saldoInicial: SALDO_INICIAL,
      saldoBancoCierre: aCentavos("9,000.00"),
      comprobantesPorMovimiento: { e4: 2 },
    });
    expect(r.puedeEnviar).toBe(true);
    expect(r.detalle.egresosSinComprobante).toEqual(["e1", "e2"]);
    expect(r.advertencias).toEqual([
      "Hay 2 egresos sin comprobante. Adjunta el comprobante o escribe una justificación breve.",
    ]);
  });

  it("advierte (sin bloquear) por posibles duplicados sin revisar: Telmex 798 el 23/10/2026", () => {
    const movimientos = [
      egreso("t1", "2026-10-23", "798", { descripcion: "Telmex" }),
      egreso("t2", "2026-10-23", "798", { descripcion: "Telmex" }),
    ];
    const r = validarEnvioARevision({
      movimientos,
      saldoInicial: SALDO_INICIAL,
      saldoBancoCierre: aCentavos("8,404.00"),
      comprobantesPorMovimiento: { t1: 1, t2: 1 },
    });
    expect(r.puedeEnviar).toBe(true);
    expect(r.detalle.gruposDuplicados).toEqual([["t1", "t2"]]);
    expect(r.advertencias).toEqual([
      'Hay 1 grupo de posibles duplicados sin revisar. Revisa cada uno y marca "Es correcto" o elimina el repetido.',
    ]);

    const revisado = validarEnvioARevision({
      movimientos: [movimientos[0]!, { ...movimientos[1]!, revisado_duplicado: true }],
      saldoInicial: SALDO_INICIAL,
      saldoBancoCierre: aCentavos("8,404.00"),
      comprobantesPorMovimiento: { t1: 1, t2: 1 },
    });
    expect(revisado.advertencias).toEqual([]);
  });

  it("mes sin movimientos que cuadra con el banco se puede enviar", () => {
    const r = validarEnvioARevision({
      movimientos: [],
      saldoInicial: SALDO_INICIAL,
      saldoBancoCierre: SALDO_INICIAL,
      comprobantesPorMovimiento: {},
    });
    expect(r.puedeEnviar).toBe(true);
  });
});
