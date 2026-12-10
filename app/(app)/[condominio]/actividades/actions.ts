"use server";

import { revalidatePath } from "next/cache";
import { aCentavos, aPesos, mesDeFecha, nombrePeriodo } from "@/lib/calculos";
import { permisoAccion, type PermisoAccion } from "@/lib/auth/permiso-accion";
import type { Rol } from "@/lib/auth/roles";
import { mesAdmiteActividades, veDineroDeActividad } from "@/lib/actividades/reglas";
import { createClient } from "@/lib/supabase/server";
import { mensajeErrorBase, MENSAJE_SIN_SENAL } from "@/lib/supabase/errores";
import { quitarArchivosSinRomper } from "@/lib/supabase/quitar-archivos";
import {
  erroresDeCampos,
  esquemaActividad,
  esquemaDireccion,
  esquemaEvidencia,
  esquemaFinanzas,
  esquemaId,
  esquemaPies,
  MAX_FOTOS,
  type DatosActividad,
  type DatosEvidencia,
  type DatosFinanzas,
  type Direccion,
  type Resultado,
} from "@/lib/validaciones/actividades";

// Bitácora de actividades. La base es la regla real (RLS, candado por estado
// del mes, Storage por ruta); aquí se vuelve a revisar sesión y rol para dar
// mensajes claros. El dinero (`actividades_finanzas`) solo lo tocan
// administrador y capturista: para los demás roles se ignora por completo.

const ROLES_BITACORA: readonly Rol[] = ["administrador", "capturista", "actividades"];
const ROLES_DINERO: readonly Rol[] = ["administrador", "capturista"];

type Cliente = Awaited<ReturnType<typeof createClient>>;
type Permitido = Extract<PermisoAccion, { ok: true }>;

const NO_ENCONTRADA = "No encontramos esa actividad. Puede que ya se haya borrado.";

function refrescar(condominioId: string) {
  revalidatePath(`/${condominioId}/actividades`, "layout");
}

/** Mes (de la vista sin saldos) que corresponde a la fecha, si admite cambios para el rol. */
async function periodoParaFecha(
  supabase: Cliente,
  condominioId: string,
  rol: Rol,
  fecha: string,
): Promise<{ ok: true; periodoId: string } | { ok: false; error: string }> {
  const { anio, mes } = mesDeFecha(fecha);
  const { data: periodo, error } = await supabase
    .from("periodos_estado")
    .select("id, estado")
    .eq("condominio_id", condominioId)
    .eq("anio", anio)
    .eq("mes", mes)
    .maybeSingle();
  if (error) return { ok: false, error: mensajeErrorBase(error, MENSAJE_SIN_SENAL) };
  const nombre = nombrePeriodo({ anio, mes });
  if (!periodo?.id || !periodo.estado) {
    return { ok: false, error: `El mes de ${nombre} todavía no está abierto. Pide al administrador que lo abra.` };
  }
  if (!mesAdmiteActividades(periodo.estado, rol)) {
    return {
      ok: false,
      error:
        periodo.estado === "cerrado"
          ? `El mes de ${nombre} ya está cerrado. Solo el administrador puede reabrirlo.`
          : `El mes de ${nombre} está en revisión: solo el administrador puede corregirlo.`,
    };
  }
  return { ok: true, periodoId: periodo.id };
}

/** Actividad + estado de su mes, revisando que este usuario pueda gestionarla. */
async function actividadGestionable(
  supabase: Cliente,
  condominioId: string,
  actividadId: string,
  permiso: Permitido,
): Promise<
  | { ok: true; actividad: { id: string; periodo_id: string; estado: "borrador" | "lista"; creado_por: string | null } }
  | { ok: false; error: string }
> {
  const { data: a, error } = await supabase
    .from("actividades")
    .select("id, periodo_id, estado, creado_por")
    .eq("id", actividadId)
    .eq("condominio_id", condominioId)
    .maybeSingle();
  if (error) return { ok: false, error: mensajeErrorBase(error, MENSAJE_SIN_SENAL) };
  if (!a) return { ok: false, error: NO_ENCONTRADA };
  if (permiso.rol === "actividades" && a.creado_por !== permiso.usuarioId) {
    return { ok: false, error: "Solo puedes cambiar las actividades que tú registraste." };
  }
  const { data: p } = await supabase
    .from("periodos_estado")
    .select("estado")
    .eq("id", a.periodo_id)
    .maybeSingle();
  if (!p?.estado || !mesAdmiteActividades(p.estado, permiso.rol)) {
    return {
      ok: false,
      error:
        p?.estado === "en_revision"
          ? "Ese mes está en revisión: solo el administrador puede corregirlo."
          : "Ese mes ya está cerrado: la actividad es de solo lectura.",
    };
  }
  return { ok: true, actividad: a };
}

/** Guarda (o quita) el dinero relacionado. Solo se llama con rol administrador o capturista. */
async function escribirFinanzas(
  supabase: Cliente,
  condominioId: string,
  actividadId: string,
  periodoId: string,
  datos: DatosFinanzas,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const monto = datos.monto === "" ? null : Number(aPesos(aCentavos(datos.monto)));
  const movimientoId = datos.movimientoId === "" ? null : datos.movimientoId;

  if (movimientoId) {
    const { data: mov, error } = await supabase
      .from("movimientos")
      .select("id, periodo_id")
      .eq("id", movimientoId)
      .eq("condominio_id", condominioId)
      .maybeSingle();
    if (error) return { ok: false, error: mensajeErrorBase(error, MENSAJE_SIN_SENAL) };
    if (!mov) return { ok: false, error: "No encontramos ese movimiento. Elige otro." };
    if (mov.periodo_id !== periodoId) {
      return { ok: false, error: "El movimiento debe ser del mismo mes que la actividad." };
    }
  }

  const { data: existente, error: errorLeer } = await supabase
    .from("actividades_finanzas")
    .select("actividad_id")
    .eq("actividad_id", actividadId)
    .eq("condominio_id", condominioId)
    .maybeSingle();
  if (errorLeer) return { ok: false, error: mensajeErrorBase(errorLeer, MENSAJE_SIN_SENAL) };

  if (monto === null && movimientoId === null) {
    if (!existente) return { ok: true };
    const { error } = await supabase
      .from("actividades_finanzas")
      .delete()
      .eq("actividad_id", actividadId)
      .eq("condominio_id", condominioId);
    return error ? { ok: false, error: mensajeErrorBase(error, "No pudimos quitar el dinero relacionado.") } : { ok: true };
  }

  // Sin upsert: en la base solo se pueden actualizar monto y movimiento (privilegio por columna).
  const { error } = existente
    ? await supabase
        .from("actividades_finanzas")
        .update({ monto_informativo: monto, movimiento_id: movimientoId })
        .eq("actividad_id", actividadId)
        .eq("condominio_id", condominioId)
    : await supabase.from("actividades_finanzas").insert({
        actividad_id: actividadId,
        condominio_id: condominioId,
        monto_informativo: monto,
        movimiento_id: movimientoId,
      });
  return error ? { ok: false, error: mensajeErrorBase(error, "No pudimos guardar el dinero relacionado.") } : { ok: true };
}

function filaActividad(datos: DatosActividad, periodoId: string) {
  return {
    periodo_id: periodoId,
    fecha: datos.fecha,
    seccion_id: datos.seccionId,
    titulo: datos.titulo.trim(),
    descripcion: datos.descripcion.trim() === "" ? null : datos.descripcion.trim(),
    estado: datos.lista ? ("lista" as const) : ("borrador" as const),
  };
}

/**
 * Crea la actividad. `finanzas` solo se toma en cuenta si quien guarda es
 * administrador o capturista; para los demás roles se ignora.
 * Si la actividad se guardó pero el dinero no, regresa ok con `aviso`.
 */
export async function crearActividad(
  condominioId: string,
  datos: DatosActividad,
  finanzas?: DatosFinanzas,
): Promise<Resultado<{ id: string; periodoId: string; aviso: string | null }>> {
  const permiso = await permisoAccion(condominioId, ROLES_BITACORA);
  if (!permiso.ok) return permiso;

  const validado = esquemaActividad.safeParse(datos);
  if (!validado.success) {
    return { ok: false, error: "Revisa los datos marcados.", campos: erroresDeCampos(validado.error) };
  }
  const conDinero = veDineroDeActividad(permiso.rol) && finanzas !== undefined;
  const dinero = conDinero ? esquemaFinanzas.safeParse(finanzas) : null;
  if (dinero && !dinero.success) {
    return { ok: false, error: "Revisa el dinero relacionado.", campos: erroresDeCampos(dinero.error) };
  }

  try {
    const supabase = await createClient();
    const periodo = await periodoParaFecha(supabase, condominioId, permiso.rol, validado.data.fecha);
    if (!periodo.ok) return periodo;

    const { data, error } = await supabase
      .from("actividades")
      .insert({ ...filaActividad(validado.data, periodo.periodoId), condominio_id: condominioId })
      .select("id, periodo_id")
      .single();
    if (error || !data) return { ok: false, error: mensajeErrorBase(error, "No pudimos guardar la actividad.") };

    let aviso: string | null = null;
    if (dinero?.success && (dinero.data.monto !== "" || dinero.data.movimientoId !== "")) {
      const r = await escribirFinanzas(supabase, condominioId, data.id, data.periodo_id, dinero.data);
      if (!r.ok) aviso = `La actividad se guardó, pero el dinero relacionado no: ${r.error}`;
    }

    refrescar(condominioId);
    return { ok: true, datos: { id: data.id, periodoId: data.periodo_id, aviso } };
  } catch {
    return { ok: false, error: MENSAJE_SIN_SENAL };
  }
}

export async function actualizarActividad(
  condominioId: string,
  actividadId: string,
  datos: DatosActividad,
  finanzas?: DatosFinanzas,
): Promise<Resultado<{ periodoId: string; aviso: string | null }>> {
  const permiso = await permisoAccion(condominioId, ROLES_BITACORA);
  if (!permiso.ok) return permiso;
  if (!esquemaId.safeParse(actividadId).success) return { ok: false, error: NO_ENCONTRADA };

  const validado = esquemaActividad.safeParse(datos);
  if (!validado.success) {
    return { ok: false, error: "Revisa los datos marcados.", campos: erroresDeCampos(validado.error) };
  }
  const conDinero = veDineroDeActividad(permiso.rol) && finanzas !== undefined;
  const dinero = conDinero ? esquemaFinanzas.safeParse(finanzas) : null;
  if (dinero && !dinero.success) {
    return { ok: false, error: "Revisa el dinero relacionado.", campos: erroresDeCampos(dinero.error) };
  }

  try {
    const supabase = await createClient();
    const actual = await actividadGestionable(supabase, condominioId, actividadId, permiso);
    if (!actual.ok) return actual;
    const periodo = await periodoParaFecha(supabase, condominioId, permiso.rol, validado.data.fecha);
    if (!periodo.ok) return periodo;

    const { data, error } = await supabase
      .from("actividades")
      .update(filaActividad(validado.data, periodo.periodoId))
      .eq("id", actividadId)
      .eq("condominio_id", condominioId)
      .select("id, periodo_id")
      .maybeSingle();
    if (error) return { ok: false, error: mensajeErrorBase(error) };
    if (!data) return { ok: false, error: "No encontramos esa actividad o ya no se puede modificar." };

    let aviso: string | null = null;
    if (dinero?.success) {
      const r = await escribirFinanzas(supabase, condominioId, actividadId, data.periodo_id, dinero.data);
      if (!r.ok) aviso = `Los cambios se guardaron, pero el dinero relacionado no: ${r.error}`;
    }

    refrescar(condominioId);
    return { ok: true, datos: { periodoId: data.periodo_id, aviso } };
  } catch {
    return { ok: false, error: MENSAJE_SIN_SENAL };
  }
}

/** Solo administrador y capturista: monto informativo y/o movimiento ligado. */
export async function guardarFinanzas(
  condominioId: string,
  actividadId: string,
  finanzas: DatosFinanzas,
): Promise<Resultado> {
  const permiso = await permisoAccion(condominioId, ROLES_DINERO);
  if (!permiso.ok) return permiso;
  if (!esquemaId.safeParse(actividadId).success) return { ok: false, error: NO_ENCONTRADA };
  const validado = esquemaFinanzas.safeParse(finanzas);
  if (!validado.success) {
    return { ok: false, error: "Revisa el dinero relacionado.", campos: erroresDeCampos(validado.error) };
  }
  try {
    const supabase = await createClient();
    const actual = await actividadGestionable(supabase, condominioId, actividadId, permiso);
    if (!actual.ok) return actual;
    const r = await escribirFinanzas(supabase, condominioId, actividadId, actual.actividad.periodo_id, validado.data);
    if (!r.ok) return r;
    refrescar(condominioId);
    return { ok: true };
  } catch {
    return { ok: false, error: MENSAJE_SIN_SENAL };
  }
}

/** Borra primero la actividad (las filas de evidencias caen en cascada) y después, si se puede, sus fotos. */
export async function eliminarActividad(
  condominioId: string,
  actividadId: string,
): Promise<Resultado<{ periodoId: string }>> {
  const permiso = await permisoAccion(condominioId, ROLES_BITACORA);
  if (!permiso.ok) return permiso;
  if (!esquemaId.safeParse(actividadId).success) return { ok: false, error: NO_ENCONTRADA };

  try {
    const supabase = await createClient();
    const actual = await actividadGestionable(supabase, condominioId, actividadId, permiso);
    if (!actual.ok) return actual;
    if (permiso.rol === "actividades" && actual.actividad.estado !== "borrador") {
      return {
        ok: false,
        error: "Esta actividad ya está marcada como lista. Pide al administrador que la borre o quítale la marca primero.",
      };
    }

    // La base confirma que el borrado sí procede (dueño, estado del mes y que
    // no esté ligada a dinero) para dar un mensaje claro antes de intentarlo.
    const { data: sePuede, error: errorRpc } = await supabase.rpc("puede_borrar_actividad", {
      p_actividad: actividadId,
    });
    if (errorRpc) return { ok: false, error: mensajeErrorBase(errorRpc, MENSAJE_SIN_SENAL) };
    if (sePuede !== true) {
      return {
        ok: false,
        error:
          "Esta actividad no se puede eliminar: ya tiene información ligada o el mes no permite cambios. Pide ayuda al administrador.",
      };
    }

    const { data: evidencias, error: errorEv } = await supabase
      .from("evidencias")
      .select("storage_path")
      .eq("actividad_id", actividadId)
      .eq("condominio_id", condominioId);
    if (errorEv) return { ok: false, error: mensajeErrorBase(errorEv, MENSAJE_SIN_SENAL) };

    // Rutas ANTES de borrar: después las filas de `evidencias` ya no existen.
    const rutas = (evidencias ?? []).map((e) => e.storage_path);

    // Primero la fila (las evidencias caen en cascada); las fotos, solo si eso
    // salió bien. Una foto huérfana es inofensiva; una actividad que siguió
    // existiendo sin sus fotos perdería evidencia.
    const { error: errorBorrar } = await supabase
      .from("actividades")
      .delete()
      .eq("id", actividadId)
      .eq("condominio_id", condominioId);
    if (errorBorrar) return { ok: false, error: mensajeErrorBase(errorBorrar, "No pudimos borrar la actividad.") };

    // OJO: la política `evidencias_borrar` de Storage usa
    // puede_editar_actividad(), que exige que la actividad AÚN exista. Con el
    // cliente del usuario este borrado normalmente no procede y las fotos
    // quedan huérfanas (privadas, nada las muestra). No rompe la acción; solo
    // se registra en el log para limpiarlas después.
    await quitarArchivosSinRomper(supabase, "evidencias", rutas, `actividad ${actividadId}`);

    refrescar(condominioId);
    return { ok: true, datos: { periodoId: actual.actividad.periodo_id } };
  } catch {
    return { ok: false, error: MENSAJE_SIN_SENAL };
  }
}

/**
 * Registra la fila de `evidencias` DESPUÉS de que el navegador subió la foto al
 * bucket privado. Si esto falla, el navegador borra el archivo.
 */
export async function registrarEvidencia(
  condominioId: string,
  actividadId: string,
  datos: DatosEvidencia,
): Promise<Resultado> {
  const permiso = await permisoAccion(condominioId, ROLES_BITACORA);
  if (!permiso.ok) return permiso;
  if (!esquemaId.safeParse(actividadId).success) return { ok: false, error: NO_ENCONTRADA };

  const validado = esquemaEvidencia.safeParse(datos);
  if (!validado.success) return { ok: false, error: "Los datos de la foto no son válidos." };
  const d = validado.data;

  const carpeta = `${condominioId}/${actividadId}/`;
  if (!d.storagePath.startsWith(carpeta) || d.storagePath.includes("..") || d.storagePath.slice(carpeta.length).includes("/")) {
    return { ok: false, error: "La ruta de la foto no es válida." };
  }

  try {
    const supabase = await createClient();
    const { count } = await supabase
      .from("evidencias")
      .select("id", { count: "exact", head: true })
      .eq("actividad_id", actividadId)
      .eq("condominio_id", condominioId);
    if ((count ?? 0) >= MAX_FOTOS) {
      return { ok: false, error: `Cada actividad admite hasta ${MAX_FOTOS} fotos.` };
    }

    const esImagen = d.tipoContenido.startsWith("image/");
    const { error } = await supabase.from("evidencias").insert({
      condominio_id: condominioId,
      actividad_id: actividadId,
      storage_path: d.storagePath,
      tipo: esImagen ? "foto" : "documento",
      pie: d.pie === "" ? null : d.pie,
      orden: d.orden,
      nombre_archivo: d.nombreArchivo || null,
      tipo_contenido: d.tipoContenido || null,
      tamano_bytes: d.tamanoBytes,
    });
    if (error) return { ok: false, error: mensajeErrorBase(error, "No pudimos registrar la foto.") };
    refrescar(condominioId);
    return { ok: true };
  } catch {
    return { ok: false, error: MENSAJE_SIN_SENAL };
  }
}

/** Borra la fila de la foto y después su archivo del bucket. */
export async function eliminarEvidencia(condominioId: string, evidenciaId: string): Promise<Resultado> {
  const permiso = await permisoAccion(condominioId, ROLES_BITACORA);
  if (!permiso.ok) return permiso;
  if (!esquemaId.safeParse(evidenciaId).success) return { ok: false, error: "No encontramos esa foto." };

  try {
    const supabase = await createClient();
    const { data: ev, error } = await supabase
      .from("evidencias")
      .select("id, storage_path, actividad_id")
      .eq("id", evidenciaId)
      .eq("condominio_id", condominioId)
      .maybeSingle();
    if (error) return { ok: false, error: mensajeErrorBase(error, MENSAJE_SIN_SENAL) };
    if (!ev) return { ok: false, error: "No encontramos esa foto. Puede que ya se haya borrado." };

    const actual = await actividadGestionable(supabase, condominioId, ev.actividad_id, permiso);
    if (!actual.ok) return actual;

    // Primero la fila; el archivo, solo si eso salió bien. La actividad sigue
    // existiendo, así que la política de Storage sí permite el borrado.
    const { error: errorBorrar } = await supabase
      .from("evidencias")
      .delete()
      .eq("id", evidenciaId)
      .eq("condominio_id", condominioId);
    if (errorBorrar) return { ok: false, error: mensajeErrorBase(errorBorrar, "No pudimos quitar la foto.") };

    await quitarArchivosSinRomper(supabase, "evidencias", [ev.storage_path], `evidencia ${evidenciaId}`);

    refrescar(condominioId);
    return { ok: true };
  } catch {
    return { ok: false, error: MENSAJE_SIN_SENAL };
  }
}

/** Sube o baja una foto un lugar y deja los órdenes como 0, 1, 2… */
export async function moverEvidencia(
  condominioId: string,
  evidenciaId: string,
  direccion: Direccion,
): Promise<Resultado> {
  const permiso = await permisoAccion(condominioId, ROLES_BITACORA);
  if (!permiso.ok) return permiso;
  if (!esquemaId.safeParse(evidenciaId).success) return { ok: false, error: "No encontramos esa foto." };
  if (!esquemaDireccion.safeParse(direccion).success) return { ok: false, error: "Movimiento no válido." };

  try {
    const supabase = await createClient();
    const { data: ev, error } = await supabase
      .from("evidencias")
      .select("actividad_id")
      .eq("id", evidenciaId)
      .eq("condominio_id", condominioId)
      .maybeSingle();
    if (error) return { ok: false, error: mensajeErrorBase(error, MENSAJE_SIN_SENAL) };
    if (!ev) return { ok: false, error: "No encontramos esa foto." };

    const actual = await actividadGestionable(supabase, condominioId, ev.actividad_id, permiso);
    if (!actual.ok) return actual;

    const { data: todas, error: errorTodas } = await supabase
      .from("evidencias")
      .select("id, orden")
      .eq("actividad_id", ev.actividad_id)
      .eq("condominio_id", condominioId)
      .order("orden", { ascending: true })
      .order("creado_en", { ascending: true });
    if (errorTodas) return { ok: false, error: mensajeErrorBase(errorTodas, MENSAJE_SIN_SENAL) };

    const lista = [...(todas ?? [])];
    const i = lista.findIndex((e) => e.id === evidenciaId);
    const j = direccion === "arriba" ? i - 1 : i + 1;
    if (i < 0 || j < 0 || j >= lista.length) return { ok: true };
    [lista[i], lista[j]] = [lista[j]!, lista[i]!];

    for (const [indice, e] of lista.entries()) {
      if (e.orden === indice) continue;
      const { error: errorOrden } = await supabase
        .from("evidencias")
        .update({ orden: indice })
        .eq("id", e.id)
        .eq("condominio_id", condominioId);
      if (errorOrden) return { ok: false, error: mensajeErrorBase(errorOrden, "No pudimos cambiar el orden.") };
    }

    refrescar(condominioId);
    return { ok: true };
  } catch {
    return { ok: false, error: MENSAJE_SIN_SENAL };
  }
}

/** Guarda los pies de foto de las fotos ya subidas (solo los que cambiaron). */
export async function actualizarPies(
  condominioId: string,
  actividadId: string,
  pies: { id: string; pie: string }[],
): Promise<Resultado> {
  const permiso = await permisoAccion(condominioId, ROLES_BITACORA);
  if (!permiso.ok) return permiso;
  if (!esquemaId.safeParse(actividadId).success) return { ok: false, error: NO_ENCONTRADA };
  const validado = esquemaPies.safeParse(pies);
  if (!validado.success) return { ok: false, error: "Algún pie de foto es demasiado largo (máximo 300 caracteres)." };
  if (validado.data.length === 0) return { ok: true };

  try {
    const supabase = await createClient();
    const actual = await actividadGestionable(supabase, condominioId, actividadId, permiso);
    if (!actual.ok) return actual;
    for (const p of validado.data) {
      const { error } = await supabase
        .from("evidencias")
        .update({ pie: p.pie === "" ? null : p.pie })
        .eq("id", p.id)
        .eq("actividad_id", actividadId)
        .eq("condominio_id", condominioId);
      if (error) return { ok: false, error: mensajeErrorBase(error, "No pudimos guardar los pies de foto.") };
    }
    refrescar(condominioId);
    return { ok: true };
  } catch {
    return { ok: false, error: MENSAJE_SIN_SENAL };
  }
}
