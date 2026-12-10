import "server-only";

import type { createClient } from "@/lib/supabase/server";

type Cliente = Awaited<ReturnType<typeof createClient>>;

/**
 * Borra archivos de Storage DESPUÉS de haber borrado su fila en la base.
 * Nunca rompe la acción: si falla (sin señal, o la política de Storage ya no
 * lo permite porque el movimiento/actividad dueño se borró), solo lo registra.
 * Un archivo huérfano es inofensivo: el bucket es privado y nada lo muestra.
 *
 * Nota: Storage no devuelve error cuando RLS bloquea el borrado; simplemente
 * borra menos archivos. Por eso también se compara cuántos se borraron.
 */
export async function quitarArchivosSinRomper(
  supabase: Cliente,
  bucket: "comprobantes" | "evidencias",
  rutas: string[],
  contexto: string,
): Promise<void> {
  if (rutas.length === 0) return;
  try {
    const { data, error } = await supabase.storage.from(bucket).remove(rutas);
    if (error) {
      console.error(`[storage] No se borraron archivos de ${bucket} (${contexto}):`, error.message);
      return;
    }
    const borrados = data?.length ?? 0;
    if (borrados < rutas.length) {
      console.error(
        `[storage] Quedaron ${rutas.length - borrados} archivo(s) huérfano(s) en ${bucket} (${contexto}).`,
      );
    }
  } catch (e) {
    console.error(`[storage] Error al borrar archivos de ${bucket} (${contexto}):`, e);
  }
}
