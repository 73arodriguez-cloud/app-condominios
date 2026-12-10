// Lee la dirección y la llave pública de Supabase.
// Ambas son públicas (llegan al navegador): la seguridad la dan las reglas RLS.
// Se leen con `process.env.NEXT_PUBLIC_...` literal para que Next las incluya
// en el código del navegador.

export function obtenerConfigSupabase(): { url: string; anonKey: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) return null;
  return { url, anonKey };
}

/** `false` si todavía no se pegaron las llaves de Supabase en `.env.local` / Vercel. */
export function supabaseConfigurado(): boolean {
  return obtenerConfigSupabase() !== null;
}
