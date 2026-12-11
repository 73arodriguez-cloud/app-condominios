// Lee la dirección y la llave pública de Supabase.
// Ambas son públicas (llegan al navegador): la seguridad la dan las reglas RLS.
// Se leen con `process.env.NEXT_PUBLIC_...` literal para que Next las incluya
// en el código del navegador.

/**
 * Deja solo `https://<proyecto>.supabase.co`. El panel de Supabase a veces
 * muestra la dirección con `/rest/v1/` al final; si se pega así, las llamadas
 * de login y de Storage fallan con "Invalid path specified in request URL".
 */
export function normalizarUrlSupabase(valor: string | undefined): string | null {
  const limpio = valor?.trim();
  if (!limpio) return null;
  try {
    return new URL(limpio).origin;
  } catch {
    return null;
  }
}

export function obtenerConfigSupabase(): { url: string; anonKey: string } | null {
  const url = normalizarUrlSupabase(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) return null;
  return { url, anonKey };
}

/** `false` si todavía no se pegaron las llaves de Supabase en `.env.local` / Vercel. */
export function supabaseConfigurado(): boolean {
  return obtenerConfigSupabase() !== null;
}
