"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { Download, LoaderCircle, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Botón "Compartir" del PDF.
// - Celular (Android / iPhone): baja el PDF y abre la hoja de compartir del
//   teléfono (ahí aparece WhatsApp) con navigator.share({ files }).
// - Si el navegador no puede compartir archivos (casi todas las computadoras):
//   el mismo botón dice "Descargar" y guarda el PDF.

let compartibleEnCache: boolean | undefined;

function leerCompartible(): boolean {
  if (compartibleEnCache !== undefined) return compartibleEnCache;
  try {
    compartibleEnCache =
      typeof navigator !== "undefined" &&
      typeof navigator.canShare === "function" &&
      navigator.canShare({ files: [new File([""], "prueba.pdf", { type: "application/pdf" })] });
  } catch {
    compartibleEnCache = false;
  }
  return compartibleEnCache;
}

const sinSuscripcion = () => () => {};
const enServidor = () => false;

function descargar(archivo: File) {
  const enlace = URL.createObjectURL(archivo);
  const a = document.createElement("a");
  a.href = enlace;
  a.download = archivo.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(enlace), 60_000);
}

async function mensajeDeError(respuesta: Response): Promise<string> {
  const generico = "No pudimos preparar el PDF. Intenta de nuevo.";
  if (!(respuesta.headers.get("Content-Type") ?? "").startsWith("text/plain")) return generico;
  const texto = (await respuesta.text().catch(() => "")).trim();
  return texto ? texto.slice(0, 200) : generico;
}

export function BotonCompartir({
  url,
  nombreArchivo,
  titulo,
  className,
}: {
  /** Ruta del Route Handler o URL firmada de una versión guardada. */
  url: string;
  nombreArchivo: string;
  /** Título para la hoja de compartir. */
  titulo: string;
  className?: string;
}) {
  const compartible = useSyncExternalStore(sinSuscripcion, leerCompartible, enServidor);
  const [cargando, setCargando] = useState(false);
  const [pideOtroToque, setPideOtroToque] = useState(false);
  // El PDF ya descargado se reutiliza: tocar dos veces no lo vuelve a generar.
  const archivoRef = useRef<File | null>(null);

  async function obtenerArchivo(): Promise<File> {
    if (archivoRef.current) return archivoRef.current;
    const respuesta = await fetch(url, { cache: "no-store" });
    if (!respuesta.ok) throw new Error(await mensajeDeError(respuesta));
    const blob = await respuesta.blob();
    const archivo = new File([blob], nombreArchivo, { type: "application/pdf" });
    archivoRef.current = archivo;
    return archivo;
  }

  async function alTocar() {
    setCargando(true);
    try {
      const archivo = await obtenerArchivo();
      if (compartible && navigator.canShare?.({ files: [archivo] })) {
        try {
          await navigator.share({ files: [archivo], title: titulo });
          setPideOtroToque(false);
        } catch (error) {
          if (error instanceof DOMException && error.name === "AbortError") return; // canceló
          if (error instanceof DOMException && error.name === "NotAllowedError") {
            // iPhone: si el PDF tardó en prepararse, pide tocar de nuevo.
            setPideOtroToque(true);
            toast("El PDF ya está listo. Toca «Compartir ahora».");
            return;
          }
          throw error;
        }
      } else {
        descargar(archivo);
        toast.success("Listo: el PDF se guardó en Descargas.");
      }
    } catch (error) {
      toast.error(
        error instanceof Error && error.message
          ? error.message
          : "No pudimos preparar el PDF. Intenta de nuevo.",
      );
    } finally {
      setCargando(false);
    }
  }

  const etiqueta = cargando
    ? "Preparando…"
    : compartible
      ? pideOtroToque
        ? "Compartir ahora"
        : "Compartir"
      : "Descargar";

  return (
    <Button
      type="button"
      variant="outline"
      onClick={alTocar}
      disabled={cargando}
      aria-busy={cargando}
      className={cn("h-12 gap-2 px-4 text-base", className)}
    >
      {cargando ? (
        <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
      ) : compartible ? (
        <Share2 className="size-5" aria-hidden="true" />
      ) : (
        <Download className="size-5" aria-hidden="true" />
      )}
      {etiqueta}
    </Button>
  );
}
