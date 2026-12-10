"use client";

import { useRef, useState } from "react";
import { Camera, CheckCircle2, FileText, FolderOpen, LoaderCircle, TriangleAlert, X } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  ACCEPT_ARCHIVOS,
  ErrorArchivo,
  liberarVistaPrevia,
  prepararArchivo,
  type ArchivoListo,
} from "@/lib/movimientos/archivos";
import {
  NOMBRE_TIPO_COMPROBANTE,
  TIPOS_COMPROBANTE,
  type TipoComprobante,
} from "@/lib/validaciones/movimientos";

export type EstadoSubida = { estado: "subiendo" | "subido" | "error"; error?: string };

type Props = {
  archivos: ArchivoListo[];
  onCambio: (archivos: ArchivoListo[]) => void;
  /** Estado de subida por clave (lo pone quien sube). */
  estados?: Record<string, EstadoSubida>;
  deshabilitado?: boolean;
};

const claseBoton =
  "flex min-h-14 flex-1 items-center justify-center gap-2 rounded-xl border-2 border-dashed border-input bg-background px-3 text-base font-medium outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50";

/**
 * Siempre DOS opciones: "Tomar foto" (cámara trasera) y "Elegir archivo"
 * (galería, PDF o XML). Las fotos se comprimen antes de subir.
 */
export function SelectorComprobantes({ archivos, onCambio, estados = {}, deshabilitado }: Props) {
  const camara = useRef<HTMLInputElement>(null);
  const galeria = useRef<HTMLInputElement>(null);
  const [preparando, setPreparando] = useState(0);
  const [errores, setErrores] = useState<string[]>([]);

  async function agregar(lista: FileList | null, input: HTMLInputElement | null) {
    const nuevos = Array.from(lista ?? []);
    if (input) input.value = ""; // permite volver a elegir el mismo archivo
    if (nuevos.length === 0) return;
    setErrores([]);
    setPreparando((n) => n + nuevos.length);
    const listos: ArchivoListo[] = [];
    const fallas: string[] = [];
    for (const archivo of nuevos) {
      try {
        listos.push(await prepararArchivo(archivo));
      } catch (e) {
        fallas.push(e instanceof ErrorArchivo ? e.message : `No pudimos leer "${archivo.name}".`);
      } finally {
        setPreparando((n) => n - 1);
      }
    }
    if (listos.length > 0) onCambio([...archivos, ...listos]);
    setErrores(fallas);
  }

  function quitar(clave: string) {
    const quitado = archivos.find((a) => a.clave === clave);
    if (quitado) liberarVistaPrevia(quitado);
    onCambio(archivos.filter((a) => a.clave !== clave));
  }

  function cambiarTipo(clave: string, tipo: TipoComprobante) {
    onCambio(archivos.map((a) => (a.clave === clave ? { ...a, tipo } : a)));
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-3">
        <button
          type="button"
          className={claseBoton}
          onClick={() => camara.current?.click()}
          disabled={deshabilitado}
        >
          <Camera className="size-6" aria-hidden="true" />
          Tomar foto
        </button>
        <button
          type="button"
          className={claseBoton}
          onClick={() => galeria.current?.click()}
          disabled={deshabilitado}
        >
          <FolderOpen className="size-6" aria-hidden="true" />
          Elegir archivo
        </button>
      </div>
      <input
        ref={camara}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => void agregar(e.currentTarget.files, e.currentTarget)}
      />
      <input
        ref={galeria}
        type="file"
        accept={ACCEPT_ARCHIVOS}
        multiple
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => void agregar(e.currentTarget.files, e.currentTarget)}
      />

      {preparando > 0 ? (
        <p className="flex items-center gap-2 text-base text-muted-foreground" role="status">
          <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
          Preparando {preparando === 1 ? "la foto" : `${preparando} archivos`}…
        </p>
      ) : null}

      {errores.length > 0 ? (
        <ul role="alert" className="flex flex-col gap-1 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {errores.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      ) : null}

      {archivos.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {archivos.map((a) => {
            const subida = estados[a.clave];
            return (
              <li
                key={a.clave}
                className={cn(
                  "flex items-center gap-3 rounded-xl p-2 ring-1 ring-foreground/10",
                  subida?.estado === "error" && "ring-destructive/50",
                )}
              >
                {a.vistaPrevia ? (
                  // eslint-disable-next-line @next/next/no-img-element -- vista previa local (blob:)
                  <img src={a.vistaPrevia} alt="" className="size-16 shrink-0 rounded-lg object-cover" />
                ) : (
                  <span className="flex size-16 shrink-0 items-center justify-center rounded-lg bg-muted">
                    <FileText className="size-7 text-muted-foreground" aria-hidden="true" />
                  </span>
                )}
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <p className="truncate text-sm font-medium">{a.nombre}</p>
                  <p className="text-xs text-muted-foreground">{(a.archivo.size / 1024).toFixed(0)} KB</p>
                  {subida?.estado === "subiendo" ? (
                    <p className="flex items-center gap-1 text-sm text-muted-foreground">
                      <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> Subiendo…
                    </p>
                  ) : subida?.estado === "subido" ? (
                    <p className="flex items-center gap-1 text-sm text-emerald-800">
                      <CheckCircle2 className="size-4" aria-hidden="true" /> Subido
                    </p>
                  ) : subida?.estado === "error" ? (
                    <p className="flex items-start gap-1 text-sm text-destructive">
                      <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> {subida.error}
                    </p>
                  ) : (
                    <label className="flex items-center gap-2 text-sm text-muted-foreground">
                      <span className="sr-only">Tipo de comprobante</span>
                      <select
                        value={a.tipo}
                        disabled={deshabilitado}
                        onChange={(e) => cambiarTipo(a.clave, e.currentTarget.value as TipoComprobante)}
                        className="h-9 rounded-md border border-input bg-background px-2 text-base text-foreground"
                      >
                        {TIPOS_COMPROBANTE.map((t) => (
                          <option key={t} value={t}>
                            {NOMBRE_TIPO_COMPROBANTE[t]}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                </div>
                {subida?.estado !== "subido" && subida?.estado !== "subiendo" ? (
                  <button
                    type="button"
                    onClick={() => quitar(a.clave)}
                    disabled={deshabilitado}
                    className="flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
                    aria-label={`Quitar ${a.nombre}`}
                  >
                    <X className="size-5" aria-hidden="true" />
                  </button>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
