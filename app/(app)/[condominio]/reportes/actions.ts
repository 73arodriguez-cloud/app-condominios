"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { permisoAccion } from "@/lib/auth/permiso-accion";
import { ErrorReporte, obtenerPeriodoReporte } from "@/lib/pdf/datos";
import { generarBufferReporte, guardarVersionReporte } from "@/lib/pdf/reporte";
import { TIPOS_REPORTE } from "@/lib/pdf/tipos";
import { createClient } from "@/lib/supabase/server";

// "Guardar versión": acción explícita del administrador. Genera el PDF,
// pide el número de versión, lo sube al bucket privado `reportes` y registra
// la fila. Ver/compartir (GET) nunca guarda.

export type ResultadoGuardarVersion =
  | { ok: true; version: number; mensaje: string }
  | { ok: false; error: string };

const esquemaEntrada = z.object({
  condominioId: z.guid(),
  periodoId: z.guid(),
  tipo: z.enum(TIPOS_REPORTE),
});

export async function guardarVersionReporteAccion(
  condominioId: string,
  periodoId: string,
  tipo: string,
): Promise<ResultadoGuardarVersion> {
  const entrada = esquemaEntrada.safeParse({ condominioId, periodoId, tipo });
  if (!entrada.success) return { ok: false, error: "No encontramos ese reporte." };
  const datos = entrada.data;

  const permiso = await permisoAccion(datos.condominioId, ["administrador"]);
  if (!permiso.ok) return permiso;

  try {
    const supabase = await createClient();
    const periodo = await obtenerPeriodoReporte(supabase, datos.condominioId, datos.periodoId);
    if (!periodo) return { ok: false, error: "No encontramos ese mes." };

    const pdf = await generarBufferReporte(supabase, datos.condominioId, periodo, datos.tipo);
    const version = await guardarVersionReporte(
      supabase,
      datos.condominioId,
      periodo,
      datos.tipo,
      pdf,
    );
    if (!version) {
      return { ok: false, error: "No pudimos guardar la versión. Intenta de nuevo en un momento." };
    }

    revalidatePath(`/${datos.condominioId}/reportes`);
    return { ok: true, version, mensaje: `Versión ${version} guardada` };
  } catch (error) {
    if (error instanceof ErrorReporte) return { ok: false, error: error.message };
    console.error("[reportes] Error al guardar la versión", error);
    return { ok: false, error: "No pudimos generar el PDF. Intenta de nuevo en un momento." };
  }
}
