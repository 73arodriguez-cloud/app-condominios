import "server-only";

import {
  obtenerCondominioPdf,
  obtenerDatosActividades,
  obtenerDatosFinanzas,
} from "@/lib/pdf/datos";
import { generarPdfActividades, generarPdfFinanzas } from "@/lib/pdf/generar";
import type { PeriodoPdf, TipoReporte } from "@/lib/pdf/tipos";
import type { createClient } from "@/lib/supabase/server";

// Lógica común del reporte, usada por:
// - el Route Handler GET (solo genera y muestra; nunca guarda), y
// - la Server Action "Guardar versión" (genera y guarda una versión nueva).
// Siempre con el cliente de Supabase DEL USUARIO: RLS sigue aplicando.

type Cliente = Awaited<ReturnType<typeof createClient>>;

export const LIMITE_PESO_PDF = 10 * 1024 * 1024;

/** Genera el PDF (finanzas o actividades) del mes y devuelve sus bytes. */
export async function generarBufferReporte(
  supabase: Cliente,
  condominioId: string,
  periodo: PeriodoPdf,
  tipo: TipoReporte,
): Promise<Buffer> {
  const condominio = await obtenerCondominioPdf(supabase, condominioId);
  const pdf =
    tipo === "finanzas"
      ? await generarPdfFinanzas(
          await obtenerDatosFinanzas(supabase, condominioId, condominio, periodo),
        )
      : await generarPdfActividades(
          await obtenerDatosActividades(supabase, condominioId, condominio, periodo),
        );
  if (pdf.byteLength > LIMITE_PESO_PDF) {
    console.warn(
      `[reportes] El PDF de ${tipo} (${periodo.nombre}) pesa ${(pdf.byteLength / 1048576).toFixed(1)} MB (> 10 MB).`,
    );
  }
  return pdf;
}

/**
 * Guarda el PDF como versión nueva: pide el número a la base
 * (`siguiente_version_reporte`), sube el archivo al bucket privado `reportes`
 * sin sobrescribir y registra la fila en la tabla `reportes`. Si dos personas
 * guardan a la vez, la restricción única hace que se reintente con el
 * siguiente número. Devuelve el número de versión, o null si no se pudo.
 * Solo debe llamarse desde una acción explícita del administrador.
 */
export async function guardarVersionReporte(
  supabase: Cliente,
  condominioId: string,
  periodo: PeriodoPdf,
  tipo: TipoReporte,
  pdf: Buffer,
): Promise<number | null> {
  const mes = String(periodo.mes).padStart(2, "0");
  for (let intento = 0; intento < 3; intento++) {
    const { data: version, error } = await supabase.rpc("siguiente_version_reporte", {
      p_periodo: periodo.id,
      p_tipo: tipo,
    });
    if (error || typeof version !== "number") {
      console.error("[reportes] No se obtuvo la versión", error);
      return null;
    }

    const ruta = `${condominioId}/${periodo.id}/v${version}-${tipo}-${periodo.anio}-${mes}.pdf`;
    const subida = await supabase.storage.from("reportes").upload(ruta, pdf, {
      contentType: "application/pdf",
      upsert: false,
    });
    if (subida.error) {
      if (/exist|duplicate/i.test(subida.error.message)) continue;
      console.error("[reportes] No se pudo subir el PDF", subida.error);
      return null;
    }

    const { error: errorFila } = await supabase.from("reportes").insert({
      condominio_id: condominioId,
      periodo_id: periodo.id,
      tipo,
      version,
      storage_path: ruta,
    });
    if (errorFila) {
      if (errorFila.code === "23505") continue; // otra persona tomó ese número
      console.error("[reportes] No se pudo registrar la versión", errorFila);
      return null;
    }
    return version;
  }
  return null;
}
