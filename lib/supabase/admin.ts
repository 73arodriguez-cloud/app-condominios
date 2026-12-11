import "server-only";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { normalizarUrlSupabase } from "@/lib/supabase/config";

/**
 * Cliente con la llave `service_role`: SALTA todas las reglas RLS.
 *
 * - Solo en el servidor (el import "server-only" rompe el build si alguien lo
 *   importa desde un componente del navegador).
 * - Úsalo únicamente para tareas de administración que RLS no permite por diseño
 *   (por ejemplo, invitar usuarios por correo) y SIEMPRE después de comprobar en
 *   el servidor que quien lo pide es administrador del condominio.
 * - Nunca lo uses para leer datos "porque RLS estorba": eso es un hueco de seguridad.
 */
export function createAdminClient() {
  const url = normalizarUrlSupabase(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !serviceRoleKey) {
    throw new Error(
      "Falta NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en el servidor.",
    );
  }
  return createSupabaseClient<Database>(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
