"use client";

import { createClient } from "@/lib/supabase/client";
import { mensajeErrorArchivo, MENSAJE_SIN_SENAL } from "@/lib/supabase/errores";
import type { TipoComprobante } from "@/lib/validaciones/movimientos";
import { registrarComprobante } from "@/app/(app)/[condominio]/movimientos/actions";

// Comprobantes en el navegador: comprimir fotos, validar y subir al bucket
// privado `comprobantes` en {condominio_id}/{movimiento_id}/{uuid}.{ext}.
// RLS de Storage solo deja subir si el mes del movimiento admite cambios.

export const LIMITE_BYTES = 10 * 1024 * 1024;

export const ACCEPT_ARCHIVOS = "image/*,application/pdf,.pdf,.xml,text/xml,application/xml";

const TIPOS_IMAGEN = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];

export type ArchivoListo = {
  /** Identificador local (para la lista en pantalla). */
  clave: string;
  archivo: File;
  nombre: string;
  tipoContenido: string;
  extension: string;
  esImagen: boolean;
  /** URL local para la vista previa (solo imágenes). */
  vistaPrevia: string | null;
  tipo: TipoComprobante;
};

function extensionDe(nombre: string): string {
  const partes = nombre.toLowerCase().split(".");
  return partes.length > 1 ? (partes.pop() ?? "") : "";
}

/** Tipo de contenido aceptado por el bucket, o null si no se acepta. */
function tipoContenidoDe(archivo: File): string | null {
  const ext = extensionDe(archivo.name);
  const tipo = archivo.type.toLowerCase();
  if (tipo === "application/pdf" || ext === "pdf") return "application/pdf";
  if (tipo === "application/xml" || tipo === "text/xml" || ext === "xml") return "application/xml";
  if (TIPOS_IMAGEN.includes(tipo)) return tipo;
  if (ext === "heic") return "image/heic";
  if (ext === "heif") return "image/heif";
  if (ext === "jpg" || ext === "jpeg") return "image/jpeg";
  if (ext === "png") return "image/png";
  if (ext === "webp") return "image/webp";
  return null;
}

const EXTENSION_DE_TIPO: Record<string, string> = {
  "application/pdf": "pdf",
  "application/xml": "xml",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
  "image/heif": "heif",
};

function claveNueva(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export class ErrorArchivo extends Error {}

/**
 * Valida y, si es foto, la comprime (~1600 px, ~500 KB) antes de subirla.
 * Los PDF y XML se suben tal cual (máximo 10 MB).
 */
export async function prepararArchivo(original: File): Promise<ArchivoListo> {
  const tipoOriginal = tipoContenidoDe(original);
  if (!tipoOriginal) {
    throw new ErrorArchivo(`"${original.name}" no se acepta. Usa una foto, un PDF o un XML.`);
  }

  let archivo = original;
  let tipoContenido = tipoOriginal;
  const esImagen = tipoOriginal.startsWith("image/");

  if (esImagen) {
    try {
      // Carga diferida: la librería solo existe en el navegador y pesa; se baja al elegir una foto.
      const { default: imageCompression } = await import("browser-image-compression");
      const comprimido = await imageCompression(original, {
        maxWidthOrHeight: 1600,
        maxSizeMB: 0.5,
        useWebWorker: true,
        fileType: "image/jpeg",
        initialQuality: 0.8,
      });
      archivo = new File([comprimido], original.name.replace(/\.[^.]+$/, "") + ".jpg", {
        type: "image/jpeg",
      });
      tipoContenido = "image/jpeg";
    } catch {
      // Algunos navegadores no pueden leer HEIC: se sube el original si cabe.
      archivo = original;
    }
  }

  if (archivo.size > LIMITE_BYTES) {
    throw new ErrorArchivo(`"${original.name}" pesa más de 10 MB. Elige un archivo más ligero.`);
  }

  return {
    clave: claveNueva(),
    archivo,
    nombre: original.name || "comprobante",
    tipoContenido,
    extension: EXTENSION_DE_TIPO[tipoContenido] ?? "bin",
    esImagen,
    vistaPrevia: esImagen && tipoContenido !== "image/heic" && tipoContenido !== "image/heif"
      ? URL.createObjectURL(archivo)
      : null,
    // Las facturas suelen llegar en PDF/XML; las fotos suelen ser recibos.
    tipo: esImagen ? "recibo" : "factura",
  };
}

/** Sube un archivo y registra su comprobante. Lanza ErrorArchivo con mensaje en español. */
export async function subirComprobante(
  condominioId: string,
  movimientoId: string,
  listo: ArchivoListo,
): Promise<void> {
  const supabase = createClient();
  const ruta = `${condominioId}/${movimientoId}/${claveNueva()}.${listo.extension}`;

  let errorSubida: Parameters<typeof mensajeErrorArchivo>[0] = null;
  try {
    const { error } = await supabase.storage.from("comprobantes").upload(ruta, listo.archivo, {
      contentType: listo.tipoContenido,
      cacheControl: "3600",
      upsert: false,
    });
    errorSubida = error;
  } catch {
    throw new ErrorArchivo(MENSAJE_SIN_SENAL);
  }
  if (errorSubida) throw new ErrorArchivo(mensajeErrorArchivo(errorSubida));

  let resultado: Awaited<ReturnType<typeof registrarComprobante>>;
  try {
    resultado = await registrarComprobante(condominioId, movimientoId, {
      storagePath: ruta,
      nombreArchivo: listo.nombre.slice(0, 255),
      tipoContenido: listo.tipoContenido,
      tamanoBytes: listo.archivo.size,
      tipo: listo.tipo,
    });
  } catch {
    resultado = { ok: false, error: MENSAJE_SIN_SENAL };
  }
  if (!resultado.ok) {
    // Sin fila no hay comprobante: se quita el archivo para no dejar basura.
    await supabase.storage.from("comprobantes").remove([ruta]).catch(() => undefined);
    throw new ErrorArchivo(resultado.error);
  }
}

export function liberarVistaPrevia(listo: ArchivoListo) {
  if (listo.vistaPrevia) URL.revokeObjectURL(listo.vistaPrevia);
}
