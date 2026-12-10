"use server";

import { revalidatePath } from "next/cache";
import { permisoAccion } from "@/lib/auth/permiso-accion";
import { createClient } from "@/lib/supabase/server";
import { mensajeErrorBase, MENSAJE_SIN_SENAL } from "@/lib/supabase/errores";
import {
  esquemaCatalogo,
  esquemaDatosCondominio,
  esquemaElementoCatalogo,
  campoNombreCatalogo,
  FRECUENCIAS,
  umbralAFraccion,
  type Catalogo,
  type Frecuencia,
} from "@/lib/validaciones/configuracion";
import { erroresDeCampos, esquemaId, type Resultado } from "@/lib/validaciones/movimientos";

// Configuración del condominio y catálogos. Solo el administrador (§3).
// La base (RLS + permisos por columna) vuelve a bloquear a cualquier otro rol.
// Los elementos de catálogo nunca se borran: se desactivan.

const SOLO_ADMIN = ["administrador"] as const;

function refrescar(condominioId: string) {
  revalidatePath(`/${condominioId}`, "layout");
}

function mensajeCatalogo(error: { code?: string | null } | null, porDefecto: string) {
  if (error?.code === "23505") return "Ya existe uno con ese nombre. Usa otro nombre.";
  if (error?.code === "23514") return "Ese nombre no es válido.";
  return mensajeErrorBase(error, porDefecto);
}

// ---------------------------------------------------------------- Condominio

export async function guardarDatosCondominio(
  condominioId: string,
  datos: { nombre: string; color: string; umbral: string },
): Promise<Resultado> {
  const permiso = await permisoAccion(condominioId, SOLO_ADMIN);
  if (!permiso.ok) return permiso;

  const validado = esquemaDatosCondominio.safeParse(datos);
  if (!validado.success) {
    return { ok: false, error: "Revisa los datos.", campos: erroresDeCampos(validado.error) };
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("condominios")
      .update({
        nombre: validado.data.nombre,
        color: validado.data.color.toLowerCase(),
        umbral_alerta: umbralAFraccion(validado.data.umbral),
      })
      .eq("id", condominioId)
      .select("id")
      .maybeSingle();
    if (error) return { ok: false, error: mensajeErrorBase(error, "No pudimos guardar los datos.") };
    if (!data) return { ok: false, error: "No tienes permiso para cambiar este condominio." };
    refrescar(condominioId);
    return { ok: true };
  } catch {
    return { ok: false, error: MENSAJE_SIN_SENAL };
  }
}

/**
 * Registra el logo ya subido (desde el navegador) al bucket `logos`.
 * Ruta esperada: {condominio_id}/logo-{timestamp}.png|jpg
 */
export async function guardarLogo(condominioId: string, ruta: string): Promise<Resultado> {
  const permiso = await permisoAccion(condominioId, SOLO_ADMIN);
  if (!permiso.ok) return permiso;

  const esperado = new RegExp(`^${condominioId}/logo-\\d{10,16}\\.(png|jpg)$`);
  if (typeof ruta !== "string" || !esperado.test(ruta)) {
    return { ok: false, error: "No pudimos registrar el logo. Súbelo de nuevo." };
  }

  try {
    const supabase = await createClient();
    const { data: anterior } = await supabase
      .from("condominios")
      .select("logo_path")
      .eq("id", condominioId)
      .maybeSingle();

    const { data, error } = await supabase
      .from("condominios")
      .update({ logo_path: ruta })
      .eq("id", condominioId)
      .select("id")
      .maybeSingle();
    if (error) return { ok: false, error: mensajeErrorBase(error, "No pudimos guardar el logo.") };
    if (!data) return { ok: false, error: "No tienes permiso para cambiar este condominio." };

    // El logo anterior ya no se usa: se quita para no dejar archivos sueltos.
    const viejo = anterior?.logo_path;
    if (viejo && viejo !== ruta && viejo.startsWith(`${condominioId}/`)) {
      await supabase.storage.from("logos").remove([viejo]).catch(() => undefined);
    }

    refrescar(condominioId);
    return { ok: true };
  } catch {
    return { ok: false, error: MENSAJE_SIN_SENAL };
  }
}

// ---------------------------------------------------------------- Catálogos

type Fila = { id: string; nombre: string; orden: number; activo: boolean };

/** Elementos de un catálogo (con la sesión del usuario: RLS aplica). */
async function leerCatalogo(condominioId: string, catalogo: Catalogo): Promise<Fila[]> {
  const supabase = await createClient();
  // Las tres tablas comparten id, nombre, orden y activo.
  const { data, error } = await supabase
    .from(catalogo as "conceptos_ingreso")
    .select("id, nombre, orden, activo")
    .eq("condominio_id", condominioId)
    .order("orden", { ascending: true })
    .order("nombre", { ascending: true });
  if (error) throw new Error(error.message);
  return data ?? [];
}

function validarCatalogo(catalogo: string): catalogo is Catalogo {
  return esquemaCatalogo.safeParse(catalogo).success;
}

export async function agregarElementoCatalogo(
  condominioId: string,
  catalogo: Catalogo,
  datos: { nombre: string; frecuencia?: Frecuencia },
): Promise<Resultado> {
  const permiso = await permisoAccion(condominioId, SOLO_ADMIN);
  if (!permiso.ok) return permiso;
  if (!validarCatalogo(catalogo)) return { ok: false, error: "Ese catálogo no existe." };

  const validado = esquemaElementoCatalogo.safeParse(datos);
  if (!validado.success) {
    return { ok: false, error: "Revisa los datos.", campos: erroresDeCampos(validado.error) };
  }
  if (catalogo === "cuentas_egreso" && !validado.data.frecuencia) {
    return { ok: false, error: "Elige la frecuencia.", campos: { frecuencia: "Elige la frecuencia." } };
  }

  try {
    const filas = await leerCatalogo(condominioId, catalogo);
    const orden = filas.reduce((max, f) => Math.max(max, f.orden), 0) + 1;
    const supabase = await createClient();
    const base = { condominio_id: condominioId, nombre: validado.data.nombre, orden };
    const { error } =
      catalogo === "cuentas_egreso"
        ? await supabase
            .from("cuentas_egreso")
            .insert({ ...base, frecuencia: validado.data.frecuencia ?? "eventual" })
        : await supabase.from(catalogo as "conceptos_ingreso").insert(base);
    if (error) return { ok: false, error: mensajeCatalogo(error, "No pudimos agregarlo.") };
    refrescar(condominioId);
    return { ok: true };
  } catch {
    return { ok: false, error: MENSAJE_SIN_SENAL };
  }
}

export async function renombrarElementoCatalogo(
  condominioId: string,
  catalogo: Catalogo,
  id: string,
  nombre: string,
): Promise<Resultado> {
  const permiso = await permisoAccion(condominioId, SOLO_ADMIN);
  if (!permiso.ok) return permiso;
  if (!validarCatalogo(catalogo)) return { ok: false, error: "Ese catálogo no existe." };
  if (!esquemaId.safeParse(id).success) return { ok: false, error: "No encontramos ese elemento." };

  const validado = campoNombreCatalogo.safeParse(nombre);
  if (!validado.success) {
    return { ok: false, error: validado.error.issues[0]?.message ?? "Revisa el nombre." };
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from(catalogo as "conceptos_ingreso")
      .update({ nombre: validado.data })
      .eq("id", id)
      .eq("condominio_id", condominioId)
      .select("id")
      .maybeSingle();
    if (error) return { ok: false, error: mensajeCatalogo(error, "No pudimos cambiar el nombre.") };
    if (!data) return { ok: false, error: "No encontramos ese elemento." };
    refrescar(condominioId);
    return { ok: true };
  } catch {
    return { ok: false, error: MENSAJE_SIN_SENAL };
  }
}

export async function cambiarFrecuenciaCuenta(
  condominioId: string,
  id: string,
  frecuencia: Frecuencia,
): Promise<Resultado> {
  const permiso = await permisoAccion(condominioId, SOLO_ADMIN);
  if (!permiso.ok) return permiso;
  if (!esquemaId.safeParse(id).success) return { ok: false, error: "No encontramos esa cuenta." };
  if (!(FRECUENCIAS as readonly string[]).includes(frecuencia)) {
    return { ok: false, error: "Elige la frecuencia." };
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("cuentas_egreso")
      .update({ frecuencia })
      .eq("id", id)
      .eq("condominio_id", condominioId)
      .select("id")
      .maybeSingle();
    if (error) return { ok: false, error: mensajeErrorBase(error, "No pudimos cambiar la frecuencia.") };
    if (!data) return { ok: false, error: "No encontramos esa cuenta." };
    refrescar(condominioId);
    return { ok: true };
  } catch {
    return { ok: false, error: MENSAJE_SIN_SENAL };
  }
}

export async function cambiarActivoCatalogo(
  condominioId: string,
  catalogo: Catalogo,
  id: string,
  activo: boolean,
): Promise<Resultado> {
  const permiso = await permisoAccion(condominioId, SOLO_ADMIN);
  if (!permiso.ok) return permiso;
  if (!validarCatalogo(catalogo)) return { ok: false, error: "Ese catálogo no existe." };
  if (!esquemaId.safeParse(id).success) return { ok: false, error: "No encontramos ese elemento." };
  if (typeof activo !== "boolean") return { ok: false, error: "Cambio no válido." };

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from(catalogo as "conceptos_ingreso")
      .update({ activo })
      .eq("id", id)
      .eq("condominio_id", condominioId)
      .select("id")
      .maybeSingle();
    if (error) return { ok: false, error: mensajeErrorBase(error) };
    if (!data) return { ok: false, error: "No encontramos ese elemento." };
    refrescar(condominioId);
    return { ok: true };
  } catch {
    return { ok: false, error: MENSAJE_SIN_SENAL };
  }
}

/** Sube o baja un lugar el elemento y renumera el orden (1, 2, 3…). */
export async function moverElementoCatalogo(
  condominioId: string,
  catalogo: Catalogo,
  id: string,
  direccion: "subir" | "bajar",
): Promise<Resultado> {
  const permiso = await permisoAccion(condominioId, SOLO_ADMIN);
  if (!permiso.ok) return permiso;
  if (!validarCatalogo(catalogo)) return { ok: false, error: "Ese catálogo no existe." };
  if (!esquemaId.safeParse(id).success) return { ok: false, error: "No encontramos ese elemento." };
  if (direccion !== "subir" && direccion !== "bajar") return { ok: false, error: "Cambio no válido." };

  try {
    const filas = await leerCatalogo(condominioId, catalogo);
    const i = filas.findIndex((f) => f.id === id);
    if (i < 0) return { ok: false, error: "No encontramos ese elemento." };
    const j = direccion === "subir" ? i - 1 : i + 1;
    if (j < 0 || j >= filas.length) return { ok: true };

    const nuevas = [...filas];
    [nuevas[i], nuevas[j]] = [nuevas[j]!, nuevas[i]!];

    const supabase = await createClient();
    const cambios = nuevas
      .map((f, indice) => ({ id: f.id, orden: indice + 1, antes: f.orden }))
      .filter((f) => f.orden !== f.antes);

    for (const c of cambios) {
      const { error } = await supabase
        .from(catalogo as "conceptos_ingreso")
        .update({ orden: c.orden })
        .eq("id", c.id)
        .eq("condominio_id", condominioId);
      if (error) return { ok: false, error: mensajeErrorBase(error, "No pudimos cambiar el orden.") };
    }
    refrescar(condominioId);
    return { ok: true };
  } catch {
    return { ok: false, error: MENSAJE_SIN_SENAL };
  }
}
