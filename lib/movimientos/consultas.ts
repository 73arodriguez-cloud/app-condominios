import "server-only";

import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import {
  aCentavos,
  claveDia,
  claveMes,
  mesAnterior,
  sumarCentavos,
  validarEnvioARevision,
  type AnioMes,
  type Centavos,
  type MovimientoCalculo,
  type ResultadoValidacionCierre,
} from "@/lib/calculos";
import type { Rol } from "@/lib/auth/roles";
import type { Database } from "@/lib/supabase/database.types";

// Consultas de lectura para periodos y movimientos. Usan el cliente con la
// sesión del usuario: RLS decide qué filas ve cada rol (el comité solo meses
// cerrados; el rol actividades, nada). Todo el dinero se convierte a centavos
// con aCentavos y se calcula con lib/calculos.

/** Filas por consulta al leer movimientos (límite de Supabase: ~1000). */
const TAMANO_BLOQUE = 1000;

export type EstadoPeriodo =Database["public"]["Enums"]["estado_periodo"];

export type Periodo = {
  id: string;
  anio: number;
  mes: number;
  estado: EstadoPeriodo;
  saldoInicial: Centavos;
  saldoBancoCierre: Centavos | null;
};

export type MovimientoLista = {
  id: string;
  fecha: string;
  tipo: "ingreso" | "egreso";
  descripcion: string;
  monto: Centavos;
  conceptoIngresoId: string | null;
  cuentaEgresoId: string | null;
  /** Nombre de la cuenta o del concepto; null = sin clasificar. */
  clasificacion: string | null;
  unidad: string | null;
  proveedor: string | null;
  revisadoDuplicado: boolean;
  justificacionSinComprobante: string | null;
  comprobantes: number;
};

export type ResumenPeriodo = {
  saldoInicial: Centavos;
  ingresos: Centavos;
  egresos: Centavos;
  saldoFinal: Centavos;
  validacion: ResultadoValidacionCierre;
  /** Ids que forman parte de un grupo de posibles duplicados. */
  duplicados: Set<string>;
  sinClasificar: Set<string>;
  sinComprobante: Set<string>;
};

function centavosONull(valor: number | null): Centavos | null {
  return valor === null ? null : aCentavos(valor, { permitirNegativo: true });
}

/** Meses del condominio que el usuario puede ver, del más reciente al más antiguo. */
export const obtenerPeriodos = cache(async (condominioId: string): Promise<Periodo[]> => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("periodos")
    .select("id, anio, mes, estado, saldo_inicial, saldo_banco_cierre")
    .eq("condominio_id", condominioId)
    .order("anio", { ascending: false })
    .order("mes", { ascending: false });
  if (error) throw new Error("No pudimos cargar los meses.");
  return (data ?? []).map((p) => ({
    id: p.id,
    anio: p.anio,
    mes: p.mes,
    estado: p.estado,
    saldoInicial: aCentavos(p.saldo_inicial, { permitirNegativo: true }),
    saldoBancoCierre: centavosONull(p.saldo_banco_cierre),
  }));
});

/** Año y mes de hoy en México. */
export function mesActualMexico(): AnioMes {
  const hoy = hoyMexico();
  const [anio, mes] = hoy.split("-").map(Number);
  return { anio: anio ?? 2000, mes: mes ?? 1 };
}

/** "AAAA-MM-DD" de hoy en México. */
export function hoyMexico(): string {
  return claveDia(new Date().toISOString());
}

/**
 * Mes que se muestra por defecto:
 * - Administrador y capturista: el mes de hoy si existe; si no, el abierto más
 *   reciente; si no, el más reciente.
 * - Comité: el último mes cerrado (RLS solo le deja ver cerrados).
 */
export function elegirPeriodoPorDefecto(periodos: readonly Periodo[], rol: Rol): Periodo | null {
  if (periodos.length === 0) return null;
  if (rol === "comite") return periodos.find((p) => p.estado === "cerrado") ?? null;
  const actual = claveMes(mesActualMexico());
  return (
    periodos.find((p) => claveMes(p) === actual) ??
    periodos.find((p) => p.estado === "abierto") ??
    periodos[0] ??
    null
  );
}

export function periodoAnteriorDe(periodos: readonly Periodo[], periodo: Periodo): Periodo | null {
  const anterior = claveMes(mesAnterior(periodo));
  return periodos.find((p) => claveMes(p) === anterior) ?? null;
}

/** Movimientos de un mes con el nombre de su cuenta/concepto y cuántos comprobantes tienen. */
export const obtenerMovimientosDePeriodo = cache(
  async (condominioId: string, periodoId: string): Promise<MovimientoLista[]> => {
    const supabase = await createClient();
    // Supabase entrega como máximo ~1000 filas por consulta: se lee en bloques
    // para que los saldos y totales del mes nunca queden incompletos. El orden
    // termina en `id` para que los bloques no se encimen ni se salten filas.
    const bloque = (desde: number) =>
      supabase
        .from("movimientos")
        .select(
          "id, fecha, tipo, descripcion, monto, concepto_ingreso_id, cuenta_egreso_id, unidad, proveedor, revisado_duplicado, justificacion_sin_comprobante, creado_en, cuenta:cuentas_egreso!movimientos_cuenta_fk(nombre), concepto:conceptos_ingreso!movimientos_concepto_fk(nombre), comprobantes(id)",
        )
        .eq("condominio_id", condominioId)
        .eq("periodo_id", periodoId)
        .order("fecha", { ascending: false })
        .order("creado_en", { ascending: false })
        .order("id", { ascending: true })
        .range(desde, desde + TAMANO_BLOQUE - 1);
    type Fila = NonNullable<Awaited<ReturnType<typeof bloque>>["data"]>[number];

    const filas: Fila[] = [];
    for (;;) {
      const { data, error } = await bloque(filas.length);
      if (error) throw new Error("No pudimos cargar los movimientos.");
      if (!data || data.length === 0) break;
      filas.push(...data);
      // Sin cortar cuando el bloque viene "incompleto": si el servidor tuviera
      // un límite menor a 1000, se seguiría leyendo hasta recibir un bloque vacío.
    }

    return filas.map((m) => ({
      id: m.id,
      fecha: m.fecha,
      tipo: m.tipo,
      descripcion: m.descripcion,
      monto: aCentavos(m.monto),
      conceptoIngresoId: m.concepto_ingreso_id,
      cuentaEgresoId: m.cuenta_egreso_id,
      clasificacion:
        m.tipo === "egreso" ? (m.cuenta?.nombre ?? null) : (m.concepto?.nombre ?? null),
      unidad: m.unidad,
      proveedor: m.proveedor,
      revisadoDuplicado: m.revisado_duplicado,
      justificacionSinComprobante: m.justificacion_sin_comprobante,
      comprobantes: Array.isArray(m.comprobantes) ? m.comprobantes.length : 0,
    }));
  },
);

export function aMovimientoCalculo(m: MovimientoLista): MovimientoCalculo {
  return {
    id: m.id,
    fecha: m.fecha,
    tipo: m.tipo,
    monto: m.monto,
    concepto_ingreso_id: m.conceptoIngresoId,
    cuenta_egreso_id: m.cuentaEgresoId,
    descripcion: m.descripcion,
    revisado_duplicado: m.revisadoDuplicado,
    justificacion_sin_comprobante: m.justificacionSinComprobante,
  };
}

/** Saldos y validaciones de cierre de un mes, todo con lib/calculos. */
export function resumirPeriodo(periodo: Periodo, movimientos: readonly MovimientoLista[]): ResumenPeriodo {
  const calculo = movimientos.map(aMovimientoCalculo);
  const ingresos = movimientos.filter((m) => m.tipo === "ingreso").map((m) => m.monto);
  const egresos = movimientos.filter((m) => m.tipo === "egreso").map((m) => m.monto);
  const comprobantesPorMovimiento: Record<string, number> = {};
  for (const m of movimientos) comprobantesPorMovimiento[m.id] = m.comprobantes;

  const validacion = validarEnvioARevision({
    movimientos: calculo,
    saldoInicial: periodo.saldoInicial,
    saldoBancoCierre: periodo.saldoBancoCierre,
    comprobantesPorMovimiento,
  });

  return {
    saldoInicial: periodo.saldoInicial,
    ingresos: sumarCentavos(ingresos),
    egresos: sumarCentavos(egresos),
    saldoFinal: validacion.detalle.saldoCalculado,
    validacion,
    duplicados: new Set(validacion.detalle.gruposDuplicados.flat()),
    sinClasificar: new Set(validacion.detalle.movimientosSinClasificar),
    sinComprobante: new Set(validacion.detalle.egresosSinComprobante),
  };
}

/** Saldo final de un mes (para encadenar el saldo inicial del siguiente). */
export async function saldoFinalDePeriodo(condominioId: string, periodo: Periodo): Promise<Centavos> {
  const movimientos = await obtenerMovimientosDePeriodo(condominioId, periodo.id);
  return resumirPeriodo(periodo, movimientos).saldoFinal;
}

export type OpcionCatalogo = { id: string; nombre: string; usos: number };

/**
 * Cuentas de egreso y conceptos de ingreso activos, con las más usadas del
 * condominio primero (últimos 400 movimientos). `incluirIds` agrega cuentas
 * inactivas que ya tiene un movimiento que se está editando.
 */
export async function obtenerCatalogosConUso(
  condominioId: string,
  incluirIds: readonly string[] = [],
): Promise<{ cuentas: OpcionCatalogo[]; conceptos: OpcionCatalogo[] }> {
  const supabase = await createClient();
  const extras = incluirIds.filter(Boolean);
  const filtro = extras.length > 0 ? `activo.eq.true,id.in.(${extras.join(",")})` : "activo.eq.true";

  const [cuentas, conceptos, usos] = await Promise.all([
    supabase
      .from("cuentas_egreso")
      .select("id, nombre, orden")
      .eq("condominio_id", condominioId)
      .or(filtro)
      .order("orden")
      .order("nombre"),
    supabase
      .from("conceptos_ingreso")
      .select("id, nombre, orden")
      .eq("condominio_id", condominioId)
      .or(filtro)
      .order("orden")
      .order("nombre"),
    supabase
      .from("movimientos")
      .select("cuenta_egreso_id, concepto_ingreso_id")
      .eq("condominio_id", condominioId)
      .order("creado_en", { ascending: false })
      .limit(400),
  ]);
  if (cuentas.error || conceptos.error) throw new Error("No pudimos cargar las cuentas.");

  const conteo = new Map<string, number>();
  for (const m of usos.data ?? []) {
    const id = m.cuenta_egreso_id ?? m.concepto_ingreso_id;
    if (id) conteo.set(id, (conteo.get(id) ?? 0) + 1);
  }

  // Se devuelven en el orden del catálogo; la pantalla elige las 5 más usadas.
  const conUso = (lista: { id: string; nombre: string }[]): OpcionCatalogo[] =>
    lista.map((c) => ({ id: c.id, nombre: c.nombre, usos: conteo.get(c.id) ?? 0 }));

  return { cuentas: conUso(cuentas.data ?? []), conceptos: conUso(conceptos.data ?? []) };
}
