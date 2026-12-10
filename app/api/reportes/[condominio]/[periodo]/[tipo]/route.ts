import { z } from "zod";
import { obtenerMembresia, obtenerUsuario } from "@/lib/auth/sesion";
import { ErrorReporte, obtenerPeriodoReporte } from "@/lib/pdf/datos";
import { motivoSinAcceso, nombreArchivoReporte, puedeVerReporte } from "@/lib/pdf/permisos";
import { generarBufferReporte } from "@/lib/pdf/reporte";
import { TIPOS_REPORTE } from "@/lib/pdf/tipos";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

// GET /api/reportes/{condominio}/{periodo}/{finanzas|actividades}
//
// Genera el PDF en el servidor con los permisos del usuario (RLS) y lo
// devuelve para verlo o compartirlo. NUNCA guarda nada: un GET puede venir de
// un enlace externo abierto con la sesión iniciada. Guardar una versión es una
// acción aparte y explícita del administrador (Server Action
// `guardarVersionReporteAccion` en la pantalla de Reportes).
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

    const pdf = await generarBufferReporte(supabase, condominioId, periodo, tipo);

    const nombreArchivo = nombreArchivoReporte(tipo, periodo.nombre);
    return new Response(new Uint8Array(pdf), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Length": String(pdf.byteLength),
        "Content-Disposition": `inline; filename="${nombreArchivo}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    if (error instanceof ErrorReporte) return respuestaTexto(500, error.message);
    console.error("[reportes] Error al generar el PDF", error);
    return respuestaTexto(500, "No pudimos generar el PDF. Intenta de nuevo en un momento.");
  }
}
