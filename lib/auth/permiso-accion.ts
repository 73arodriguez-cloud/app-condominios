import "server-only";

import { obtenerMembresia, obtenerUsuario, esCondominioIdValido } from "@/lib/auth/sesion";
import type { Rol } from "@/lib/auth/roles";
import { supabaseConfigurado } from "@/lib/supabase/config";

export type PermisoAccion =
  | { ok: true; rol: Rol; usuarioId: string }
  | { ok: false; error: string };

/**
 * Para Server Actions: vuelve a revisar sesión, membresía y rol en el servidor.
 * No redirige (las acciones devuelven un mensaje para mostrar).
 */
export async function permisoAccion(condominioId: string, roles: readonly Rol[]): Promise<PermisoAccion> {
  if (!supabaseConfigurado()) {
    return { ok: false, error: "La app todavía no está conectada a su base de datos." };
  }
  if (!esCondominioIdValido(condominioId)) {
    return { ok: false, error: "No encontramos ese condominio." };
  }
  try {
    const usuario = await obtenerUsuario();
    if (!usuario) return { ok: false, error: "Tu sesión terminó. Vuelve a entrar." };
    const membresia = await obtenerMembresia(condominioId);
    if (!membresia || !roles.includes(membresia.rol)) {
      return { ok: false, error: "No tienes permiso para hacer esto en este condominio." };
    }
    return { ok: true, rol: membresia.rol, usuarioId: usuario.id };
  } catch {
    return { ok: false, error: "No pudimos revisar tus permisos. Revisa tu señal e inténtalo de nuevo." };
  }
}
