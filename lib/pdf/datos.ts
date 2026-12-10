import "server-only";

import {
  ETIQUETA_SIN_CLASIFICAR,
  aCentavos,
  estadoResultadosMensual,
  formatoFechaCorta,
  formatoFechaLarga,
  nombreMes,
  nombrePeriodo,
  sumarCentavos,
  sumarMeses,
  type ElementoCatalogo,
  type MovimientoCalculo,
} from "@/lib/calculos";
import { colorSeguro, colorTextoSobre } from "@/lib/color";
import type { createClient } from "@/lib/supabase/server";
import type {
  ActividadPdf,
  CondominioPdf,
  DatosActividades,
  DatosFinanzas,
  EgresoPdf,
  EstadoPeriodo,
  FotoPdf,
  ImagenPdf,
  MesTendencia,
  PeriodoPdf,
  SeccionPdf,
} from "@/lib/pdf/tipos";

// Reúne los datos de los reportes con el cliente de Supabase DEL USUARIO:
// RLS sigue aplicando (el comité solo ve meses cerrados; el rol actividades
// no ve dinero). Todo el dinero se calcula con lib/calculos.

type Cliente = Awaited<ReturnType<typeof createClient>>;

/** Error con mensaje en español listo para mostrar. */
export class ErrorReporte extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = "ErrorReporte";
  }
}

const VIGENCIA_URL_FIRMADA = 5 * 60; // segundos: solo para descargar las fotos ahora
const DESCARGAS_EN_PARALELO = 4;
const ESTADOS: readonly EstadoPeriodo[] = ["abierto", "en_revision", "cerrado"];

function dosDigitos(n: number): string {
  return String(n).padStart(2, "0");
}

function ultimoDiaDelMes(anio: number, mes: number): number {
  return new Date(Date.UTC(anio, mes, 0)).getUTCDate();
}

function hoyEnMexico(): string {
  return formatoFechaLarga(new Date().toISOString());
}

// --------------------------------------------------------------------- periodo

/**
 * Mes del reporte (año, mes y estado). Usa la vista `periodos_estado`, que
 * todos los miembros pueden leer y no trae saldos.
 */
export async function obtenerPeriodoReporte(
  supabase: Cliente,
  condominioId: string,
  periodoId: string,
): Promise<PeriodoPdf | null> {
  const { data, error } = await supabase
    .from("periodos_estado")
    .select("id, anio, mes, estado")
    .eq("condominio_id", condominioId)
    .eq("id", periodoId)
    .maybeSingle();
  if (error) throw new ErrorReporte("No pudimos revisar el mes del reporte.");
  if (!data || !data.id || data.anio === null || data.mes === null || !data.estado) return null;
  if (!ESTADOS.includes(data.estado)) return null;
  return {
    id: data.id,
    anio: data.anio,
    mes: data.mes,
    estado: data.estado,
    nombre: nombrePeriodo({ anio: data.anio, mes: data.mes }),
  };
}

// --------------------------------------------------------------------- imágenes

function formatoImagen(bytes: Uint8Array): ImagenPdf["format"] | null {
  if (bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpg";
  if (
    bytes.length > 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return "png";
  }
  return null; // webp, heic, pdf…: react-pdf no los puede incrustar
}

/**
 * Descarga imágenes de un bucket privado con URLs firmadas de vida corta.
 * Devuelve solo las que se pudieron descargar y son JPG o PNG.
 */
async function descargarImagenes(
  supabase: Cliente,
  bucket: "logos" | "evidencias",
  rutas: readonly string[],
): Promise<Map<string, ImagenPdf>> {
  const resultado = new Map<string, ImagenPdf>();
  const unicas = [...new Set(rutas)];
  if (unicas.length === 0) return resultado;

  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrls(unicas, VIGENCIA_URL_FIRMADA);
  if (error || !data) return resultado;

  const pendientes = data.flatMap((d) =>
    !d.error && d.signedUrl && d.path ? [{ path: d.path, signedUrl: d.signedUrl }] : [],
  );

  let siguiente = 0;
  async function trabajador() {
    while (siguiente < pendientes.length) {
      const item = pendientes[siguiente++];
      if (!item) break;
      try {
        const respuesta = await fetch(item.signedUrl, { cache: "no-store" });
        if (!respuesta.ok) continue;
        const bytes = Buffer.from(await respuesta.arrayBuffer());
        const formato = formatoImagen(bytes);
        if (formato) resultado.set(item.path, { data: bytes, format: formato });
      } catch {
        // Una foto que no baja no debe tumbar todo el reporte.
      }
    }
  }
  await Promise.all(Array.from({ length: DESCARGAS_EN_PARALELO }, () => trabajador()));
  return resultado;
}

// ------------------------------------------------------------------ condominio

export async function obtenerCondominioPdf(
  supabase: Cliente,
  condominioId: string,
): Promise<CondominioPdf> {
  const { data, error } = await supabase
    .from("condominios")
    .select("nombre, color, logo_path")
    .eq("id", condominioId)
    .maybeSingle();
  if (error || !data) throw new ErrorReporte("No pudimos cargar los datos del condominio.");

  let logo: ImagenPdf | null = null;
  if (data.logo_path) {
    const imagenes = await descargarImagenes(supabase, "logos", [data.logo_path]);
    logo = imagenes.get(data.logo_path) ?? null;
  }
  const color = colorSeguro(data.color);
  return { nombre: data.nombre, color, colorTexto: colorTextoSobre(color), logo };
}

// -------------------------------------------------------------------- finanzas

const TAMANO_BLOQUE = 1000;

interface FilaMovimiento {
  id: string;
  periodo_id: string;
  fecha: string;
  tipo: "ingreso" | "egreso";
  monto: number;
  descripcion: string;
  concepto_ingreso_id: string | null;
  cuenta_egreso_id: string | null;
  creado_en: string;
}

/** Todos los movimientos del rango (en bloques: Supabase entrega máx. ~1000 por consulta). */
async function leerMovimientos(
  supabase: Cliente,
  condominioId: string,
  desde: string,
  hasta: string,
): Promise<FilaMovimiento[]> {
  const filas: FilaMovimiento[] = [];
  for (let vuelta = 0; vuelta < 200; vuelta++) {
    const { data, error } = await supabase
      .from("movimientos")
      .select(
        "id, periodo_id, fecha, tipo, monto, descripcion, concepto_ingreso_id, cuenta_egreso_id, creado_en",
      )
      .eq("condominio_id", condominioId)
      .gte("fecha", desde)
      .lte("fecha", hasta)
      .order("fecha", { ascending: true })
      .order("creado_en", { ascending: true })
      .order("id", { ascending: true })
      .range(filas.length, filas.length + TAMANO_BLOQUE - 1);
    if (error) throw new ErrorReporte("No pudimos leer los movimientos del mes.");
    if (!data || data.length === 0) break;
    filas.push(...data);
  }
  return filas;
}

function aCalculo(m: FilaMovimiento): MovimientoCalculo {
  return {
    id: m.id,
    fecha: m.fecha,
    tipo: m.tipo,
    monto: aCentavos(m.monto),
    concepto_ingreso_id: m.concepto_ingreso_id,
    cuenta_egreso_id: m.cuenta_egreso_id,
    descripcion: m.descripcion,
  };
}

interface FilaCatalogo {
  id: string;
  nombre: string;
  orden: number;
  activo: boolean;
}

function aElementoCatalogo(c: FilaCatalogo): ElementoCatalogo {
  return { id: c.id, nombre: c.nombre, orden: c.orden };
}

export async function obtenerDatosFinanzas(
  supabase: Cliente,
  condominioId: string,
  condominio: CondominioPdf,
  periodo: PeriodoPdf,
): Promise<DatosFinanzas> {
  const fin = { anio: periodo.anio, mes: periodo.mes };
  const inicio = sumarMeses(fin, -11);
  const desde = `${inicio.anio}-${dosDigitos(inicio.mes)}-01`;
  const hasta = `${fin.anio}-${dosDigitos(fin.mes)}-${dosDigitos(ultimoDiaDelMes(fin.anio, fin.mes))}`;

  const [periodoFila, conceptos, cuentas, periodosRango, filas] = await Promise.all([
    supabase.from("periodos").select("saldo_inicial").eq("id", periodo.id).maybeSingle(),
    supabase
      .from("conceptos_ingreso")
      .select("id, nombre, orden, activo")
      .eq("condominio_id", condominioId),
    supabase
      .from("cuentas_egreso")
      .select("id, nombre, orden, activo")
      .eq("condominio_id", condominioId),
    supabase
      .from("periodos")
      .select("id, anio, mes")
      .eq("condominio_id", condominioId)
      .gte("anio", inicio.anio)
      .lte("anio", fin.anio),
    leerMovimientos(supabase, condominioId, desde, hasta),
  ]);

  if (periodoFila.error || !periodoFila.data) {
    throw new ErrorReporte("No tienes acceso a los saldos de este mes.");
  }
  if (conceptos.error || cuentas.error || periodosRango.error) {
    throw new ErrorReporte("No pudimos leer los catálogos del condominio.");
  }

  const catalogoIngresos = conceptos.data ?? [];
  const catalogoEgresos = cuentas.data ?? [];
  const movimientos = filas.map(aCalculo);
  const saldoInicial = aCentavos(periodoFila.data.saldo_inicial, { permitirNegativo: true });

  // Estado de resultados del mes (lib/calculos): solo movimientos de ESTE periodo.
  const idsDelPeriodo = new Set(filas.filter((f) => f.periodo_id === periodo.id).map((f) => f.id));
  const movimientosDelMes = movimientos.filter((m) => idsDelPeriodo.has(m.id));
  const estado = estadoResultadosMensual({
    anio: periodo.anio,
    mes: periodo.mes,
    saldoInicial,
    movimientos: movimientosDelMes,
    conceptosIngreso: catalogoIngresos.map(aElementoCatalogo),
    cuentasEgreso: catalogoEgresos.map(aElementoCatalogo),
  });

  // Ingresos: todos los conceptos activos (como el Excel) y los inactivos con monto.
  const conceptosActivos = new Set(catalogoIngresos.filter((c) => c.activo).map((c) => c.id));
  const ingresos = estado.ingresos
    .filter((r) => r.monto !== 0 || (r.id !== null && conceptosActivos.has(r.id)))
    .map(({ nombre, monto }) => ({ nombre, monto }));
  // Egresos por cuenta: solo las que tuvieron gasto (son muchas cuentas).
  const egresosPorCuenta = estado.egresos
    .filter((r) => r.monto !== 0)
    .map(({ nombre, monto }) => ({ nombre, monto }));

  // Detalle de egresos (fecha, concepto, monto, cuenta), por fecha.
  const nombreCuenta = new Map(catalogoEgresos.map((c) => [c.id, c.nombre]));
  const egresos: EgresoPdf[] = filas
    .filter((f) => f.periodo_id === periodo.id && f.tipo === "egreso")
    .map((f) => ({
      id: f.id,
      fecha: formatoFechaCorta(f.fecha),
      concepto: f.descripcion,
      cuenta: f.cuenta_egreso_id
        ? (nombreCuenta.get(f.cuenta_egreso_id) ?? "Cuenta no encontrada")
        : ETIQUETA_SIN_CLASIFICAR,
      monto: aCentavos(f.monto),
    }));

  // Tendencia de 12 meses: totales de cada mes con la misma función del estado.
  const periodosVisibles = new Set(
    (periodosRango.data ?? []).map((p) => `${p.anio}-${dosDigitos(p.mes)}`),
  );
  const tendencia: MesTendencia[] = [];
  for (let i = 0; i < 12; i++) {
    const { anio, mes } = sumarMeses(inicio, i);
    const totales = estadoResultadosMensual({
      anio,
      mes,
      saldoInicial: 0,
      movimientos,
      conceptosIngreso: [],
      cuentasEgreso: [],
    });
    tendencia.push({
      anio,
      mes,
      etiqueta: `${nombreMes(mes).slice(0, 3)} ${String(anio).slice(2)}`,
      ingresos: totales.totalIngresos,
      egresos: totales.totalEgresos,
      conDatos: periodosVisibles.has(`${anio}-${dosDigitos(mes)}`),
    });
  }

  return {
    condominio,
    periodo,
    resumen: {
      saldoInicial: estado.saldoInicial,
      totalIngresos: estado.totalIngresos,
      totalDisponible: sumarCentavos([estado.saldoInicial, estado.totalIngresos]),
      totalEgresos: estado.totalEgresos,
      saldoFinal: estado.saldoFinal,
    },
    ingresos,
    egresosPorCuenta,
    egresos,
    tendencia,
    generadoEn: hoyEnMexico(),
  };
}

// ----------------------------------------------------------------- actividades

function enBloques<T>(lista: readonly T[], tamano: number): T[][] {
  const bloques: T[][] = [];
  for (let i = 0; i < lista.length; i += tamano) bloques.push(lista.slice(i, i + tamano));
  return bloques;
}

/**
 * Actividades "listas para reporte" del mes, agrupadas por sección, con sus
 * fotos. No toca ninguna tabla de dinero (actividades_finanzas).
 */
export async function obtenerDatosActividades(
  supabase: Cliente,
  condominioId: string,
  condominio: CondominioPdf,
  periodo: PeriodoPdf,
): Promise<DatosActividades> {
  const [secciones, actividades] = await Promise.all([
    supabase
      .from("secciones_actividad")
      .select("id, nombre, orden")
      .eq("condominio_id", condominioId)
      .order("orden", { ascending: true })
      .order("nombre", { ascending: true }),
    supabase
      .from("actividades")
      .select("id, seccion_id, titulo, descripcion, fecha, orden")
      .eq("condominio_id", condominioId)
      .eq("periodo_id", periodo.id)
      .eq("estado", "lista")
      .order("orden", { ascending: true })
      .order("fecha", { ascending: true }),
  ]);
  if (secciones.error || actividades.error) {
    throw new ErrorReporte("No pudimos leer las actividades del mes.");
  }

  const listaActividades = actividades.data ?? [];
  const ids = listaActividades.map((a) => a.id);

  type FilaEvidencia = { actividad_id: string; storage_path: string; pie: string | null; orden: number };
  const evidencias: FilaEvidencia[] = [];
  for (const bloque of enBloques(ids, 100)) {
    const { data, error } = await supabase
      .from("evidencias")
      .select("actividad_id, storage_path, pie, orden")
      .eq("condominio_id", condominioId)
      .eq("tipo", "foto")
      .in("actividad_id", bloque)
      .order("orden", { ascending: true })
      .order("creado_en", { ascending: true });
    if (error) throw new ErrorReporte("No pudimos leer las fotos de las actividades.");
    evidencias.push(...(data ?? []));
  }

  const imagenes = await descargarImagenes(
    supabase,
    "evidencias",
    evidencias.map((e) => e.storage_path),
  );

  const fotosPorActividad = new Map<string, { fotos: FotoPdf[]; omitidas: number }>();
  for (const e of evidencias) {
    const grupo = fotosPorActividad.get(e.actividad_id) ?? { fotos: [], omitidas: 0 };
    const imagen = imagenes.get(e.storage_path);
    if (imagen) grupo.fotos.push({ imagen, pie: e.pie?.trim() || null });
    else grupo.omitidas += 1;
    fotosPorActividad.set(e.actividad_id, grupo);
  }

  const porSeccion = new Map<string, ActividadPdf[]>();
  for (const a of listaActividades) {
    const grupo = fotosPorActividad.get(a.id);
    const actividad: ActividadPdf = {
      id: a.id,
      titulo: a.titulo,
      fecha: formatoFechaLarga(a.fecha),
      descripcion: a.descripcion?.trim() || null,
      fotos: grupo?.fotos ?? [],
      fotosOmitidas: grupo?.omitidas ?? 0,
    };
    const lista = porSeccion.get(a.seccion_id) ?? [];
    lista.push(actividad);
    porSeccion.set(a.seccion_id, lista);
  }

  const seccionesPdf: SeccionPdf[] = (secciones.data ?? [])
    .map((s) => ({ id: s.id, nombre: s.nombre, actividades: porSeccion.get(s.id) ?? [] }))
    .filter((s) => s.actividades.length > 0);

  return { condominio, periodo, secciones: seccionesPdf, generadoEn: hoyEnMexico() };
}
