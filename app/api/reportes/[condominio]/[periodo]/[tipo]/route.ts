import { z } from "zod";
import { obtenerMembresia, obtenerUsuario } from "@/lib/auth/sesion";
import {
  ErrorReporte,
  obtenerCondominioPdf,
  obtenerDatosActividades,
  obtenerDatosFinanzas,
  obtenerPeriodoReporte,
} from "@/lib/pdf/datos";
import { generarPdfActividades, generarPdfFinanzas } from "@/lib/pdf/generar";
import {
  guardaVersiones,
  motivoSinAcceso,
  nombreArchivoReporte,
  puedeVerReporte,
} from "@/lib/pdf/permisos";
import { TIPOS_REPORTE, type PeriodoPdf, type TipoReporte } from "@/lib/pdf/tipos";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

// GET /api/reportes/{condominio}/{periodo}/{finanzas|actividades}
//
// Genera el PDF en el servidor con los permisos del usuario (RLS) y lo
// devuelve para verlo en el navegador. Si quien lo pide es el administrador,
// además guarda una versión nueva en el bucket privado `reportes` y la
// registra en la tabla `reportes` (nunca se sobrescribe una versión).
//
// Nota: con `cacheComponents` activado Next no admite `export const runtime`;
// los Route Handlers ya corren en Node.js, que es lo que necesita react-pdf.

export const maxDuration = 60;

const esquemaParametros = z.object({
  condominio: z.guid(),
  periodo: z.guid(),
  tipo: z.enum(TIPOS_REPORTE),
});

type Contexto = { params: Promise<{ condominio: string; periodo: string; tipo: string }> };

function respuestaTexto(status: number, mensaje: string): Response {
  return new Response(mensaje, {
    status,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "private, no-store",
    },
  });
}

export async function GET(_request: Request, contexto: Contexto): Promise<Response> {
  const parametros = esquemaParametros.safeParse(await contexto.params);
  if (!parametros.success) return respuestaTexto(404, "No encontramos ese reporte.");
  const { condominio: condominioId, periodo: periodoId, tipo } = parametros.data;

  if (!supabaseConfigurado()) {
    return respuestaTexto(503, "La app todavía no está conectada a su base de datos.");
  }

  const usuario = await obtenerUsuario();
  if (!usuario) return respuestaTexto(401, "Tu sesión terminó. Vuelve a entrar para ver el reporte.");

  const membresia = await obtenerMembresia(condominioId);
  if (!membresia) return respuestaTexto(404, "No encontramos ese reporte.");

  // El rol actividades nunca recibe montos: ni siquiera se consulta nada más.
  if (membresia.rol === "actividades") {
    return respuestaTexto(403, motivoSinAcceso(membresia.rol, tipo));
  }

  try {
    const supabase = await createClient();
    const periodo = await obtenerPeriodoReporte(supabase, condominioId, periodoId);
    if (!periodo) return respuestaTexto(404, "No encontramos ese mes.");

    if (!puedeVerReporte(membresia.rol, tipo, periodo.estado)) {
      return respuestaTexto(403, motivoSinAcceso(membresia.rol, tipo));
    }

    const condominio = await obtenerCondominioPdf(supabase, condominioId);
    const pdf =
      tipo === "finanzas"
        ? await generarPdfFinanzas(
            await obtenerDatosFinanzas(supabase, condominioId, condominio, periodo),
          )
        : await generarPdfActividades(
            await obtenerDatosActividades(supabase, condominioId, condominio, periodo),
          );

    let version: number | null = null;
    if (guardaVersiones(membresia.rol)) {
      version = await guardarVersion(supabase, condominioId, periodo, tipo, pdf);
    }

    const nombreArchivo = nombreArchivoReporte(tipo, periodo.nombre);
    const encabezados = new Headers({
      "Content-Type": "application/pdf",
      "Content-Length": String(pdf.byteLength),
      "Content-Disposition": `inline; filename="${nombreArchivo}"`,
      "Cache-Control": "private, no-store",
      "X-Reporte-Guardado": !guardaVersiones(membresia.rol) ? "no-aplica" : version ? "si" : "no",
    });
    if (version) encabezados.set("X-Reporte-Version", String(version));
    if (pdf.byteLength > 10 * 1024 * 1024) {
      console.warn(
        `[reportes] El PDF de ${tipo} (${periodo.nombre}) pesa ${(pdf.byteLength / 1048576).toFixed(1)} MB (> 10 MB).`,
      );
    }

    return new Response(new Uint8Array(pdf), { status: 200, headers: encabezados });
  } catch (error) {
    if (error instanceof ErrorReporte) return respuestaTexto(500, error.message);
    console.error("[reportes] Error al generar el PDF", error);
    return respuestaTexto(500, "No pudimos generar el PDF. Intenta de nuevo en un momento.");
  }
}

type Cliente = Awaited<ReturnType<typeof createClient>>;

/**
 * Guarda el PDF como versión nueva: pide el número a la base, sube el archivo
 * (sin sobrescribir) y registra la fila. Si dos personas generan a la vez, la
 * restricción única hace que se reintente con el siguiente número.
 * Devuelve el número de versión, o null si no se pudo guardar (el PDF se
 * entrega de todos modos).
 */
async function guardarVersion(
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
