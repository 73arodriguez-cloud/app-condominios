import "server-only";

import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { esRol, rutaInicioDeRol, type Rol } from "@/lib/auth/roles";

// Ayudantes de servidor para saber quién está usando la app y con qué rol.
//
// - Usan el cliente con la sesión del usuario: RLS sigue aplicando.
// - `cache()` de React evita repetir la misma consulta en una misma petición
//   (el layout y la página pueden preguntar lo mismo).
// - Con `cacheComponents`, los componentes que los llamen deben estar dentro de
//   un `<Suspense>` porque leen cookies.

export type Usuario = { id: string; email: string | null };

export type Membresia = { rol: Rol };

export type CondominioResumen = {
  id: string;
  nombre: string;
  logo_path: string | null;
  color: string | null;
};

export type MiCondominio = CondominioResumen & { rol: Rol };

/** Los identificadores de condominio son UUID; cualquier otra cosa no existe. */
const esquemaCondominioId = z.guid();

export function esCondominioIdValido(valor: string): boolean {
  return esquemaCondominioId.safeParse(valor).success;
}

/** Usuario con sesión iniciada, o `null`. */
export const obtenerUsuario = cache(async (): Promise<Usuario | null> => {
  if (!supabaseConfigurado()) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) return null;
  const email = typeof data.claims.email === "string" ? data.claims.email : null;
  return { id: data.claims.sub, email };
});

/** Nombre para saludar: el del perfil o, si no hay, la parte del correo antes de la @. */
export const obtenerNombreUsuario = cache(async (): Promise<string> => {
  const usuario = await obtenerUsuario();
  if (!usuario) return "";
  const supabase = await createClient();
  const { data } = await supabase
    .from("perfiles")
    .select("nombre")
    .eq("id", usuario.id)
    .maybeSingle();
  const nombre = data?.nombre?.trim();
  if (nombre) return nombre;
  return usuario.email?.split("@")[0] ?? "";
});

/** Rol del usuario en ese condominio (solo membresías activas), o `null`. */
export const obtenerMembresia = cache(
  async (condominioId: string): Promise<Membresia | null> => {
    if (!esCondominioIdValido(condominioId)) return null;
    const usuario = await obtenerUsuario();
    if (!usuario) return null;

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("membresias")
      .select("rol")
      .eq("user_id", usuario.id)
      .eq("condominio_id", condominioId)
      .eq("activo", true)
      .maybeSingle();

    if (error) {
      throw new Error("No pudimos revisar tus permisos en este condominio.");
    }
    if (!data || !esRol(data.rol)) return null;
    return { rol: data.rol };
  },
);

/** Datos del condominio para el encabezado (nombre, logo, color). */
export const obtenerCondominio = cache(
  async (condominioId: string): Promise<CondominioResumen | null> => {
    if (!esCondominioIdValido(condominioId)) return null;
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("condominios")
      .select("id, nombre, logo_path, color")
      .eq("id", condominioId)
      .maybeSingle();
    if (error) {
      throw new Error("No pudimos cargar los datos del condominio.");
    }
    return data ?? null;
  },
);

/** Condominios donde el usuario tiene membresía activa, ordenados por nombre. */
export const obtenerMisCondominios = cache(async (): Promise<MiCondominio[]> => {
  const usuario = await obtenerUsuario();
  if (!usuario) return [];

  const supabase = await createClient();
  const { data: membresias, error } = await supabase
    .from("membresias")
    .select("condominio_id, rol")
    .eq("user_id", usuario.id)
    .eq("activo", true);

  if (error) {
    throw new Error("No pudimos cargar tus condominios.");
  }
  if (!membresias || membresias.length === 0) return [];

  const ids = membresias.map((m) => m.condominio_id);
  const { data: condominios, error: errorCondominios } = await supabase
    .from("condominios")
    .select("id, nombre, logo_path, color")
    .in("id", ids);

  if (errorCondominios) {
    throw new Error("No pudimos cargar tus condominios.");
  }

  const rolPorCondominio = new Map<string, Rol>();
  for (const m of membresias) {
    if (esRol(m.rol)) rolPorCondominio.set(m.condominio_id, m.rol);
  }

  return (condominios ?? [])
    .flatMap((c) => {
      const rol = rolPorCondominio.get(c.id);
      return rol ? [{ ...c, rol }] : [];
    })
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es-MX"));
});

/**
 * Exige sesión, membresía activa y uno de los roles indicados.
 * - Sin sesión → /iniciar-sesion.
 * - No es miembro del condominio → 404 (no revelamos que existe).
 * - Rol sin permiso → a su pantalla de inicio (el rol `actividades` va a Actividades).
 */
export async function exigirRol(
  condominioId: string,
  roles: readonly Rol[],
): Promise<{ usuario: Usuario; rol: Rol }> {
  const usuario = await obtenerUsuario();
  if (!usuario) redirect("/iniciar-sesion");

  const membresia = await obtenerMembresia(condominioId);
  if (!membresia) notFound();

  if (!roles.includes(membresia.rol)) {
    redirect(rutaInicioDeRol(condominioId, membresia.rol));
  }

  return { usuario, rol: membresia.rol };
}
