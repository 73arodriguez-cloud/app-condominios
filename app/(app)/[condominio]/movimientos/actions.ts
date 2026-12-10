"use server";

import { revalidatePath } from "next/cache";
import { aCentavos, aPesos, mesDeFecha, nombrePeriodo } from "@/lib/calculos";
import { permisoAccion } from "@/lib/auth/permiso-accion";
import type { Rol } from "@/lib/auth/roles";
import { puedeEditarEnEstado } from "@/lib/movimientos/reglas";
import { createClient } from "@/lib/supabase/server";
import { mensajeErrorBase, MENSAJE_SIN_SENAL } from "@/lib/supabase/errores";
import { quitarArchivosSinRomper } from "@/lib/supabase/quitar-archivos";
import {
  erroresDeCampos,
  esquemaComprobante,
  esquemaId,
  esquemaMovimiento,
  type DatosComprobante,
  type DatosMovimiento,
  type Resultado,
} from "@/lib/validaciones/movimientos";

const ROLES_CAPTURA: readonly Rol[] = ["administrador", "capturista"];

type Cliente = Awaited<ReturnType<typeof createClient>>;

type FilaMovimiento = {
  periodo_id: string;
  fecha: string;
  tipo: "ingreso" | "egreso";
  descripcion: string;
  monto: number;
  concepto_ingreso_id: string | null;
  cuenta_egreso_id: string | null;
  unidad: string | null;
  proveedor: string | null;
  referencia: string | null;
  notas: string | null;
  justificacion_sin_comprobante: string | null;
};

const vacioANull = (texto: string) => (texto.trim() === "" ? null : texto.trim());

function refrescar(condominioId: string) {
  // Inicio, movimientos y periodos dependen de los movimientos.
  revalidatePath(`/${condominioId}`, "layout");
}

/** Convierte lo capturado en la fila de `movimientos`, con su mes ya resuelto. */
async function prepararFila(
  supabase: Cliente,
  condominioId: string,
  rol: Rol,
  datos: DatosMovimiento,
): Promise<{ ok: true; fila: FilaMovimiento } | { ok: false; error: string }> {
  const centavos = aCentavos(datos.monto);
  const { anio, mes } = mesDeFecha(datos.fecha);

  const { data: periodo, error } = await supabase
    .from("periodos")
    .select("id, estado")
    .eq("condominio_id", condominioId)
    .eq("anio", anio)
    .eq("mes", mes)
    .maybeSingle();
  if (error) return { ok: false, error: mensajeErrorBase(error, MENSAJE_SIN_SENAL) };
  if (!periodo) {
    return {
      ok: false,
      error: `El mes de ${nombrePeriodo({ anio, mes })} todavía no está abierto. Pide al administrador que lo abra en Periodos.`,
    };
  }
  if (!puedeEditarEnEstado(periodo.estado, rol)) {
    return {
      ok: false,
      error:
        periodo.estado === "cerrado"
          ? `El mes de ${nombrePeriodo({ anio, mes })} ya está cerrado. Solo el administrador puede reabrirlo.`
          : `El mes de ${nombrePeriodo({ anio, mes })} está en revisión: solo el administrador puede corregirlo.`,
    };
  }

  const id = datos.clasificacionId || null;
  let descripcion = datos.descripcion.trim();
  if (!descripcion) {
    // La descripción es obligatoria en la base: si no la escribieron, se usa el nombre de la cuenta.
    if (id) {
      const tabla = datos.tipo === "egreso" ? "cuentas_egreso" : "conceptos_ingreso";
      const { data: cat } = await supabase
        .from(tabla)
        .select("nombre")
        .eq("condominio_id", condominioId)
        .eq("id", id)
        .maybeSingle();
      descripcion = cat?.nombre ?? "";
    }
    if (!descripcion) descripcion = datos.tipo === "egreso" ? "Egreso sin clasificar" : "Ingreso sin clasificar";
  }

  return {
    ok: true,
    fila: {
      periodo_id: periodo.id,
      fecha: datos.fecha,
      tipo: datos.tipo,
      descripcion,
      // aPesos da el texto exacto "1717.46"; Number() lo manda igual en JSON.
      monto: Number(aPesos(centavos)),
      cuenta_egreso_id: datos.tipo === "egreso" ? id : null,
      concepto_ingreso_id: datos.tipo === "ingreso" ? id : null,
      unidad: vacioANull(datos.unidad),
      proveedor: vacioANull(datos.proveedor),
      referencia: vacioANull(datos.referencia),
      notas: vacioANull(datos.notas),
      justificacion_sin_comprobante: datos.tipo === "egreso" ? vacioANull(datos.justificacion) : null,
    },
  };
}

export async function crearMovimiento(
  condominioId: string,
  datos: DatosMovimiento,
): Promise<Resultado<{ id: string; periodoId: string }>> {
  const permiso = await permisoAccion(condominioId, ROLES_CAPTURA);
  if (!permiso.ok) return permiso;

  const validado = esquemaMovimiento.safeParse(datos);
  if (!validado.success) {
    return { ok: false, error: "Revisa los datos marcados.", campos: erroresDeCampos(validado.error) };
  }

  try {
    const supabase = await createClient();
    const preparado = await prepararFila(supabase, condominioId, permiso.rol, validado.data);
    if (!preparado.ok) return preparado;

    const { data, error } = await supabase
      .from("movimientos")
      .insert({ ...preparado.fila, condominio_id: condominioId, origen: "manual" })
      .select("id, periodo_id")
      .single();
    if (error || !data) return { ok: false, error: mensajeErrorBase(error) };

    refrescar(condominioId);
    return { ok: true, datos: { id: data.id, periodoId: data.periodo_id } };
  } catch {
    return { ok: false, error: MENSAJE_SIN_SENAL };
  }
}

export async function actualizarMovimiento(
  condominioId: string,
  movimientoId: string,
  datos: DatosMovimiento,
): Promise<Resultado<{ periodoId: string }>> {
  const permiso = await permisoAccion(condominioId, ROLES_CAPTURA);
  if (!permiso.ok) return permiso;
  if (!esquemaId.safeParse(movimientoId).success) return { ok: false, error: "No encontramos ese movimiento." };

  const validado = esquemaMovimiento.safeParse(datos);
  if (!validado.success) {
    return { ok: false, error: "Revisa los datos marcados.", campos: erroresDeCampos(validado.error) };
  }

  try {
    const supabase = await createClient();
    const preparado = await prepararFila(supabase, condominioId, permiso.rol, validado.data);
    if (!preparado.ok) return preparado;

    const { data, error } = await supabase
      .from("movimientos")
      .update(preparado.fila)
      .eq("id", movimientoId)
      .eq("condominio_id", condominioId)
      .select("id, periodo_id")
      .maybeSingle();
    if (error) return { ok: false, error: mensajeErrorBase(error) };
    if (!data) return { ok: false, error: "No encontramos ese movimiento o ya no se puede modificar." };

    refrescar(condominioId);
    return { ok: true, datos: { periodoId: data.periodo_id } };
  } catch {
    return { ok: false, error: MENSAJE_SIN_SENAL };
  }
}

/** Borra primero el movimiento y después (si se puede) los archivos de sus comprobantes. */
export async function eliminarMovimiento(
  condominioId: string,
  movimientoId: string,
): Promise<Resultado<{ periodoId: string }>> {
  const permiso = await permisoAccion(condominioId, ROLES_CAPTURA);
  if (!permiso.ok) return permiso;
  if (!esquemaId.safeParse(movimientoId).success) return { ok: false, error: "No encontramos ese movimiento." };

  try {
    const supabase = await createClient();
    const { data: mov, error } = await supabase
      .from("movimientos")
      .select("id, periodo_id, periodo:periodos!movimientos_periodo_fk(estado), comprobantes(storage_path)")
      .eq("id", movimientoId)
      .eq("condominio_id", condominioId)
      .maybeSingle();
    if (error) return { ok: false, error: mensajeErrorBase(error, MENSAJE_SIN_SENAL) };
    if (!mov) return { ok: false, error: "No encontramos ese movimiento. Puede que ya se haya borrado." };

    const estado = mov.periodo?.estado;
    if (!estado || !puedeEditarEnEstado(estado, permiso.rol)) {
      return {
        ok: false,
        error:
          estado === "cerrado"
            ? "Ese mes ya está cerrado: no se pueden borrar sus movimientos."
            : "Ese mes está en revisión: solo el administrador puede borrar movimientos.",
      };
    }

    // Rutas ANTES de borrar: después las filas de `comprobantes` ya no existen.
    const rutas = (mov.comprobantes ?? []).map((c) => c.storage_path);

    // Primero la fila (las de `comprobantes` caen en cascada); los archivos,
    // solo si eso salió bien. Un archivo huérfano es inofensivo; un movimiento
    // cuyo comprobante se borró y que siguió existiendo perdería su evidencia.
    const { error: errorBorrar } = await supabase
      .from("movimientos")
      .delete()
      .eq("id", movimientoId)
      .eq("condominio_id", condominioId);
    if (errorBorrar) return { ok: false, error: mensajeErrorBase(errorBorrar, "No pudimos borrar el movimiento.") };

    // OJO: la política `comprobantes_borrar` de Storage usa
    // puede_capturar_movimiento(), que exige que el movimiento AÚN exista.
    // Con el cliente del usuario este borrado normalmente no procede y los
    // archivos quedan huérfanos (inofensivos: privados y sin fila que los
    // muestre). No rompe la acción; solo se registra para limpiarlos después.
    await quitarArchivosSinRomper(supabase, "comprobantes", rutas, `movimiento ${movimientoId}`);

    refrescar(condominioId);
    return { ok: true, datos: { periodoId: mov.periodo_id } };
  } catch {
    return { ok: false, error: MENSAJE_SIN_SENAL };
  }
}

/** "Es correcto": deja de marcarse como posible duplicado. */
export async function marcarRevisadoDuplicado(condominioId: string, movimientoId: string): Promise<Resultado> {
  const permiso = await permisoAccion(condominioId, ROLES_CAPTURA);
  if (!permiso.ok) return permiso;
  if (!esquemaId.safeParse(movimientoId).success) return { ok: false, error: "No encontramos ese movimiento." };

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("movimientos")
      .update({ revisado_duplicado: true })
      .eq("id", movimientoId)
      .eq("condominio_id", condominioId)
      .select("id")
      .maybeSingle();
    if (error) return { ok: false, error: mensajeErrorBase(error) };
    if (!data) return { ok: false, error: "No encontramos ese movimiento." };
    refrescar(condominioId);
    return { ok: true };
  } catch {
    return { ok: false, error: MENSAJE_SIN_SENAL };
  }
}

/**
 * Registra la fila de `comprobantes` DESPUÉS de que el navegador subió el
 * archivo al bucket privado. Si esto falla, el navegador borra el archivo.
 */
export async function registrarComprobante(
  condominioId: string,
  movimientoId: string,
  datos: DatosComprobante,
): Promise<Resultado> {
  const permiso = await permisoAccion(condominioId, ROLES_CAPTURA);
  if (!permiso.ok) return permiso;
  if (!esquemaId.safeParse(movimientoId).success) return { ok: false, error: "No encontramos ese movimiento." };

  const validado = esquemaComprobante.safeParse(datos);
  if (!validado.success) return { ok: false, error: "Los datos del archivo no son válidos." };
  const d = validado.data;

  const carpeta = `${condominioId}/${movimientoId}/`;
  if (!d.storagePath.startsWith(carpeta) || d.storagePath.includes("..") || d.storagePath.slice(carpeta.length).includes("/")) {
    return { ok: false, error: "La ruta del archivo no es válida." };
  }

  try {
    const supabase = await createClient();
    const { error } = await supabase.from("comprobantes").insert({
      condominio_id: condominioId,
      movimiento_id: movimientoId,
      storage_path: d.storagePath,
      nombre_archivo: d.nombreArchivo || null,
      tipo_contenido: d.tipoContenido || null,
      tamano_bytes: d.tamanoBytes,
      tipo: d.tipo,
    });
    if (error) return { ok: false, error: mensajeErrorBase(error, "No pudimos registrar el comprobante.") };
    refrescar(condominioId);
    return { ok: true };
  } catch {
    return { ok: false, error: MENSAJE_SIN_SENAL };
  }
}

/** Borra la fila del comprobante y después su archivo del bucket. */
export async function eliminarComprobante(condominioId: string, comprobanteId: string): Promise<Resultado> {
  const permiso = await permisoAccion(condominioId, ROLES_CAPTURA);
  if (!permiso.ok) return permiso;
  if (!esquemaId.safeParse(comprobanteId).success) return { ok: false, error: "No encontramos ese comprobante." };

  try {
    const supabase = await createClient();
    const { data: comp, error } = await supabase
      .from("comprobantes")
      .select("id, storage_path, movimiento:movimientos!comprobantes_movimiento_fk(periodo:periodos!movimientos_periodo_fk(estado))")
      .eq("id", comprobanteId)
      .eq("condominio_id", condominioId)
      .maybeSingle();
    if (error) return { ok: false, error: mensajeErrorBase(error, MENSAJE_SIN_SENAL) };
    if (!comp) return { ok: false, error: "No encontramos ese comprobante. Puede que ya se haya borrado." };

    const estado = comp.movimiento?.periodo?.estado;
    if (!estado || !puedeEditarEnEstado(estado, permiso.rol)) {
      return { ok: false, error: "Ese mes ya no admite cambios: no se puede quitar el comprobante." };
    }

    // Primero la fila; el archivo, solo si eso salió bien (un archivo huérfano
    // es inofensivo; una fila sin archivo pierde evidencia). El movimiento
    // sigue existiendo, así que la política de Storage sí permite el borrado.
    const { error: errorBorrar } = await supabase
      .from("comprobantes")
      .delete()
      .eq("id", comprobanteId)
      .eq("condominio_id", condominioId);
    if (errorBorrar) return { ok: false, error: mensajeErrorBase(errorBorrar, "No pudimos quitar el comprobante.") };

    await quitarArchivosSinRomper(supabase, "comprobantes", [comp.storage_path], `comprobante ${comprobanteId}`);

    refrescar(condominioId);
    return { ok: true };
  } catch {
    return { ok: false, error: MENSAJE_SIN_SENAL };
  }
}
