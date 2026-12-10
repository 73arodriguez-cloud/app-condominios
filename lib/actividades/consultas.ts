import "server-only";

import { cache } from "react";
import { aCentavos, aPesos, claveMes, formatoFechaCorta, formatoMXN, type Centavos } from "@/lib/calculos";
import type { Rol } from "@/lib/auth/roles";
import { mesActualMexico } from "@/lib/movimientos/consultas";
import type { EstadoPeriodoTexto } from "@/lib/movimientos/reglas";
import { createClient } from "@/lib/supabase/server";
import type { EstadoActividad } from "@/lib/validaciones/actividades";

// Consultas de lectura de la bitácora. Usan el cliente con la sesión del
// usuario: RLS decide qué ve cada rol. Los meses salen de la vista
// `periodos_estado` (sin saldos), porque el rol actividades no puede leer
// `periodos`. El dinero (`actividades_finanzas`) SOLO se consulta para
// administrador y capturista: para los demás roles ni se pide.

export type PeriodoActividades = { id: string; anio: number; mes: number; estado: EstadoPeriodoTexto };

export type Seccion = { id: string; nombre: string; orden: number; activo: boolean };

export type EvidenciaVista = {
  id: string;
  storagePath: string;
  tipo: "foto" | "documento";
  pie: string | null;
  orden: number;
  nombreArchivo: string | null;
  tipoContenido: string | null;
  /** URL firmada (1 hora) o null si no se pudo generar. */
  url: string | null;
};

export type ActividadLista = {
  id: string;
  fecha: string;
  titulo: string;
  estado: EstadoActividad;
  seccionId: string;
  seccion: string;
  orden: number;
  creadoPor: string | null;
  fotos: number;
  miniatura: string | null;
};

export type ActividadDetalle = {
  id: string;
  fecha: string;
  titulo: string;
  descripcion: string | null;
  estado: EstadoActividad;
  seccionId: string;
  seccion: string;
  creadoPor: string | null;
  periodo: PeriodoActividades;
  evidencias: EvidenciaVista[];
};

export type FinanzasActividad = {
  montoInformativo: Centavos | null;
  movimientoId: string | null;
};

export type MovimientoParaVincular = {
  id: string;
  fecha: string;
  tipo: "ingreso" | "egreso";
  descripcion: string;
  monto: Centavos;
};

const VIGENCIA_URL = 60 * 60;

export function esImagenVisible(tipoContenido: string | null): boolean {
  const t = tipoContenido ?? "";
  return t.startsWith("image/") && !/hei[cf]/.test(t);
}

/** Meses del condominio (de la vista sin saldos), del más reciente al más antiguo. */
export const obtenerPeriodosEstado = cache(async (condominioId: string): Promise<PeriodoActividades[]> => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("periodos_estado")
    .select("id, anio, mes, estado")
    .eq("condominio_id", condominioId)
    .order("anio", { ascending: false })
    .order("mes", { ascending: false });
  if (error) throw new Error("No pudimos cargar los meses.");
  const lista: PeriodoActividades[] = [];
  for (const p of data ?? []) {
    if (p.id && p.anio !== null && p.mes !== null && p.estado) {
      lista.push({ id: p.id, anio: p.anio, mes: p.mes, estado: p.estado });
    }
  }
  return lista;
});

/** Meses que el rol puede consultar en la bitácora (el comité solo ve meses cerrados). */
export function periodosVisibles(periodos: readonly PeriodoActividades[], rol: Rol): PeriodoActividades[] {
  return rol === "comite" ? periodos.filter((p) => p.estado === "cerrado") : [...periodos];
}

/** Mes por defecto: el de hoy, luego el abierto más reciente, luego el más reciente. */
export function elegirPeriodoActividades(periodos: readonly PeriodoActividades[]): PeriodoActividades | null {
  if (periodos.length === 0) return null;
  const actual = claveMes(mesActualMexico());
  return (
    periodos.find((p) => claveMes(p) === actual) ??
    periodos.find((p) => p.estado === "abierto") ??
    periodos[0] ??
    null
  );
}

export const obtenerSecciones = cache(async (condominioId: string): Promise<Seccion[]> => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("secciones_actividad")
    .select("id, nombre, orden, activo")
    .eq("condominio_id", condominioId)
    .order("orden", { ascending: true })
    .order("nombre", { ascending: true });
  if (error) throw new Error("No pudimos cargar las secciones.");
  return data ?? [];
});

/** URLs firmadas (1 hora) del bucket privado `evidencias`. */
async function firmar(rutas: string[]): Promise<Map<string, string>> {
  const urls = new Map<string, string>();
  if (rutas.length === 0) return urls;
  const supabase = await createClient();
  const { data } = await supabase.storage.from("evidencias").createSignedUrls(rutas, VIGENCIA_URL);
  for (const f of data ?? []) {
    if (f.path && f.signedUrl && !f.error) urls.set(f.path, f.signedUrl);
  }
  return urls;
}

/** Actividades de un mes con su sección, número de fotos y miniatura de la primera. */
export const obtenerActividadesDePeriodo = cache(
  async (condominioId: string, periodoId: string): Promise<ActividadLista[]> => {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("actividades")
      .select(
        "id, fecha, titulo, estado, seccion_id, orden, creado_por, seccion:secciones_actividad!actividades_seccion_fk(nombre), evidencias(storage_path, orden, tipo, tipo_contenido)",
      )
      .eq("condominio_id", condominioId)
      .eq("periodo_id", periodoId)
      .order("fecha", { ascending: true })
      .order("orden", { ascending: true })
      .order("creado_en", { ascending: true });
    if (error) throw new Error("No pudimos cargar las actividades.");

    const filas = data ?? [];
    const primeras = new Map<string, string>();
    for (const a of filas) {
      const primera = [...(a.evidencias ?? [])]
        .sort((x, y) => x.orden - y.orden)
        .find((e) => e.tipo === "foto" && esImagenVisible(e.tipo_contenido));
      if (primera) primeras.set(a.id, primera.storage_path);
    }
    const urls = await firmar([...primeras.values()]);

    return filas.map((a) => {
      const ruta = primeras.get(a.id);
      return {
        id: a.id,
        fecha: a.fecha,
        titulo: a.titulo,
        estado: a.estado,
        seccionId: a.seccion_id,
        seccion: a.seccion?.nombre ?? "Sin sección",
        orden: a.orden,
        creadoPor: a.creado_por,
        fotos: (a.evidencias ?? []).length,
        miniatura: ruta ? (urls.get(ruta) ?? null) : null,
      };
    });
  },
);

/** Una actividad con su galería (URLs firmadas de 1 hora). null si no existe o RLS no deja verla. */
export const obtenerActividad = cache(
  async (condominioId: string, actividadId: string): Promise<ActividadDetalle | null> => {
    const supabase = await createClient();
    const { data: a, error } = await supabase
      .from("actividades")
      .select(
        "id, fecha, titulo, descripcion, estado, seccion_id, periodo_id, creado_por, seccion:secciones_actividad!actividades_seccion_fk(nombre), evidencias(id, storage_path, tipo, pie, orden, nombre_archivo, tipo_contenido, creado_en)",
      )
      .eq("id", actividadId)
      .eq("condominio_id", condominioId)
      .maybeSingle();
    if (error) throw new Error("No pudimos cargar la actividad.");
    if (!a) return null;

    const periodos = await obtenerPeriodosEstado(condominioId);
    const periodo = periodos.find((p) => p.id === a.periodo_id);
    if (!periodo) return null;

    const evidencias = [...(a.evidencias ?? [])].sort(
      (x, y) => x.orden - y.orden || x.creado_en.localeCompare(y.creado_en),
    );
    const urls = await firmar(evidencias.map((e) => e.storage_path));

    return {
      id: a.id,
      fecha: a.fecha,
      titulo: a.titulo,
      descripcion: a.descripcion,
      estado: a.estado,
      seccionId: a.seccion_id,
      seccion: a.seccion?.nombre ?? "Sin sección",
      creadoPor: a.creado_por,
      periodo,
      evidencias: evidencias.map((e) => ({
        id: e.id,
        storagePath: e.storage_path,
        tipo: e.tipo,
        pie: e.pie,
        orden: e.orden,
        nombreArchivo: e.nombre_archivo,
        tipoContenido: e.tipo_contenido,
        url: urls.get(e.storage_path) ?? null,
      })),
    };
  },
);

/**
 * Dinero relacionado de una actividad. LLAMAR SOLO para administrador y
 * capturista (la página decide por rol en el servidor antes de llamar).
 */
export async function obtenerFinanzasActividad(
  condominioId: string,
  actividadId: string,
): Promise<FinanzasActividad> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("actividades_finanzas")
    .select("monto_informativo, movimiento_id")
    .eq("condominio_id", condominioId)
    .eq("actividad_id", actividadId)
    .maybeSingle();
  if (error) throw new Error("No pudimos cargar el dinero relacionado.");
  return {
    montoInformativo: data?.monto_informativo != null ? aCentavos(data.monto_informativo) : null,
    movimientoId: data?.movimiento_id ?? null,
  };
}

/**
 * Movimientos que se pueden ligar a una actividad: los de meses que todavía
 * admiten cambios (y el ya ligado, aunque sea de otro mes). SOLO administrador
 * y capturista.
 */
export async function obtenerMovimientosParaVincular(
  condominioId: string,
  incluirId?: string | null,
): Promise<MovimientoParaVincular[]> {
  const supabase = await createClient();
  const periodos = (await obtenerPeriodosEstado(condominioId))
    .filter((p) => p.estado !== "cerrado")
    .map((p) => p.id);

  const columnas = "id, fecha, tipo, descripcion, monto";
  const filas: { id: string; fecha: string; tipo: "ingreso" | "egreso"; descripcion: string; monto: number }[] = [];
  if (periodos.length > 0) {
    const { data, error } = await supabase
      .from("movimientos")
      .select(columnas)
      .eq("condominio_id", condominioId)
      .in("periodo_id", periodos)
      .order("fecha", { ascending: false })
      .limit(1000);
    if (error) throw new Error("No pudimos cargar los movimientos.");
    filas.push(...(data ?? []));
  }
  if (incluirId && !filas.some((m) => m.id === incluirId)) {
    const { data } = await supabase
      .from("movimientos")
      .select(columnas)
      .eq("condominio_id", condominioId)
      .eq("id", incluirId)
      .maybeSingle();
    if (data) filas.push(data);
  }
  return filas.map((m) => ({ ...m, monto: aCentavos(m.monto) }));
}

/**
 * Datos del bloque "Dinero relacionado" para el formulario, o null si el rol
 * no ve dinero (en ese caso NO se consulta nada).
 */
export async function datosDineroParaFormulario(
  condominioId: string,
  rol: Rol,
  actividadId?: string,
): Promise<{ valores: { monto: string; movimientoId: string }; movimientos: { id: string; mes: string; etiqueta: string }[] } | null> {
  if (rol !== "administrador" && rol !== "capturista") return null;
  const finanzas = actividadId
    ? await obtenerFinanzasActividad(condominioId, actividadId)
    : { montoInformativo: null, movimientoId: null };
  const movimientos = await obtenerMovimientosParaVincular(condominioId, finanzas.movimientoId);
  return {
    valores: {
      monto: finanzas.montoInformativo !== null ? aPesos(finanzas.montoInformativo) : "",
      movimientoId: finanzas.movimientoId ?? "",
    },
    movimientos: movimientos.map((m) => ({
      id: m.id,
      mes: m.fecha.slice(0, 7),
      etiqueta: `${formatoFechaCorta(m.fecha)} · ${m.descripcion.slice(0, 40)} · ${m.tipo === "ingreso" ? "+" : "−"}${formatoMXN(m.monto)}`,
    })),
  };
}
