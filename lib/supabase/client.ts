import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/lib/supabase/database.types";
import { obtenerConfigSupabase } from "@/lib/supabase/config";

/**
 * Cliente de Supabase para componentes del navegador ("use client").
 * Solo usa la llave pública (anon); los permisos los pone RLS.
 * Útil para subir fotos directo a Storage o pedir URLs firmadas.
 */
export function createClient() {
  const config = obtenerConfigSupabase();
  if (!config) {
    throw new Error("La app todavía no está conectada a su base de datos.");
  }
  return createBrowserClient<Database>(config.url, config.anonKey);
}
