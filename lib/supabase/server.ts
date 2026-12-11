import { createServerClient } from "@supabase/ssr";
import { io } from "next/cache";
import { cookies } from "next/headers";
import type { Database } from "@/lib/supabase/database.types";
import { obtenerConfigSupabase } from "@/lib/supabase/config";

/**
 * Cliente de Supabase para Server Components, Server Actions y Route Handlers.
 * Usa la sesión del usuario (cookies), así que RLS aplica con sus permisos.
 *
 * Crear uno nuevo en cada petición; nunca compartirlo entre usuarios.
 * Con `cacheComponents`, quien lo use en un Server Component debe estar dentro
 * de un `<Suspense>` (lee cookies, que son datos de la petición).
 */
export async function createClient() {
  const config = obtenerConfigSupabase();
  if (!config) {
    throw new Error(
      "Supabase no está configurado: faltan NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_ANON_KEY.",
    );
  }

  const cookieStore = await cookies();
  // La librería de Supabase revisa la hora (vencimiento de la sesión). Con
  // cacheComponents, Next exige avisar antes que lo que sigue es de cada petición.
  await io();

  return createServerClient<Database>(config.url, config.anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // Desde un Server Component no se pueden escribir cookies. No pasa nada:
          // el proxy (proxy.ts) ya renueva la sesión en cada petición.
        }
      },
    },
  });
}
