"use client";

import { createClient } from "@/lib/supabase/client";
import { mensajeErrorArchivo, MENSAJE_SIN_SENAL } from "@/lib/supabase/errores";
import { registrarEvidencia } from "@/app/(app)/[condominio]/actividades/actions";

// Fotos de la bitácora en el navegador: comprimir (~1600 px, ~500 KB, JPEG) y
// subir al bucket privado `evidencias` en {condominio_id}/{actividad_id}/{uuid}.jpg.
// La política de Storage solo deja subir si el mes de la actividad admite cambios.

export const LIMITE_BYTES = 10 * 1024 * 1024;

const TIPOS_IMAGEN = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];

const EXTENSION_DE_TIPO: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
  "image/heif": "heif",
};

export type FotoLista = {
  clave: string;
  archivo: File;
  nombre: string;
  tipoContenido: string;
  extension: string;
  vistaPrevia: string | null;
  pie: string;
};

export class ErrorFoto extends Error {}

function claveNueva(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function tipoDe(archivo: File): string | null {
  const tipo = archivo.type.toLowerCase();
  if (TIPOS_IMAGEN.includes(tipo)) return tipo;
  const ext = archivo.name.toLowerCase().split(".").pop() ?? "";
  if (ext === "jpg" || ext === "jpeg") return "image/jpeg";
  if (ext === "png") return "image/png";
  if (ext === "webp") return "image/webp";
  if (ext === "heic") return "image/heic";
  if (ext === "heif") return "image/heif";
  return null;
}

/** Valida y comprime la foto a JPEG (~1600 px, ~500 KB). */
export async function prepararFoto(original: File): Promise<FotoLista> {
  const tipoOriginal = tipoDe(original);
  if (!tipoOriginal) throw new ErrorFoto(`"${original.name}" no es una foto. Elige una imagen.`);

  let archivo = original;
  let tipoContenido = tipoOriginal;
  try {
    // Carga diferida: la librería solo existe en el navegador y pesa.
    const { default: imageCompression } = await import("browser-image-compression");
    const comprimido = await imageCompression(original, {
      maxWidthOrHeight: 1600,
      maxSizeMB: 0.5,
      useWebWorker: true,
      fileType: "image/jpeg",
      initialQuality: 0.8,
    });
    archivo = new File([comprimido], (original.name || "foto").replace(/\.[^.]+$/, "") + ".jpg", {
      type: "image/jpeg",
    });
    tipoContenido = "image/jpeg";
  } catch {
    // Algunos navegadores no pueden leer HEIC: se sube el original si cabe.
    archivo = original;
  }

  if (archivo.size > LIMITE_BYTES) {
    throw new ErrorFoto(`"${original.name}" pesa más de 10 MB. Toma la foto de nuevo o elige otra.`);
  }

  return {
    clave: claveNueva(),
    archivo,
    nombre: original.name || "foto.jpg",
    tipoContenido,
    extension: EXTENSION_DE_TIPO[tipoContenido] ?? "jpg",
    vistaPrevia: tipoContenido === "image/heic" || tipoContenido === "image/heif" ? null : URL.createObjectURL(archivo),
    pie: "",
  };
}

/** Sube la foto y registra su evidencia. Lanza ErrorFoto con mensaje en español. */
export async function subirFoto(
  condominioId: string,
  actividadId: string,
  foto: FotoLista,
  orden: number,
): Promise<void> {
  const supabase = createClient();
  const ruta = `${condominioId}/${actividadId}/${claveNueva()}.${foto.extension}`;

  let errorSubida: Parameters<typeof mensajeErrorArchivo>[0] = null;
  try {
    const { error } = await supabase.storage.from("evidencias").upload(ruta, foto.archivo, {
      contentType: foto.tipoContenido,
      cacheControl: "3600",
      upsert: false,
    });
    errorSubida = error;
  } catch {
    throw new ErrorFoto(MENSAJE_SIN_SENAL);
  }
  if (errorSubida) throw new ErrorFoto(mensajeErrorArchivo(errorSubida, "No pudimos subir la foto. Inténtalo de nuevo."));

  let resultado: Awaited<ReturnType<typeof registrarEvidencia>>;
  try {
    resultado = await registrarEvidencia(condominioId, actividadId, {
      storagePath: ruta,
      nombreArchivo: foto.nombre.slice(0, 255),
      tipoContenido: foto.tipoContenido,
      tamanoBytes: foto.archivo.size,
      pie: foto.pie.trim().slice(0, 300),
      orden,
    });
  } catch {
    resultado = { ok: false, error: MENSAJE_SIN_SENAL };
  }
  if (!resultado.ok) {
    // Sin fila no hay evidencia: se quita el archivo para no dejar basura.
    await supabase.storage.from("evidencias").remove([ruta]).catch(() => undefined);
    throw new ErrorFoto(resultado.error);
  }
}

export function liberarFoto(foto: FotoLista) {
  if (foto.vistaPrevia) URL.revokeObjectURL(foto.vistaPrevia);
}
