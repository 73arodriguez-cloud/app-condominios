"use client";

import { useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Camera,
  CheckCircle2,
  ImageIcon,
  Images,
  LoaderCircle,
  TriangleAlert,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { claseCampo } from "@/components/movimientos/clases";
import { ErrorFoto, liberarFoto, prepararFoto, type FotoLista } from "@/lib/actividades/fotos";
import { MAX_PIE } from "@/lib/validaciones/actividades";

export type EstadoSubida = { estado: "subiendo" | "subido" | "error"; error?: string };

type Props = {
  fotos: FotoLista[];
  onCambio: (fotos: FotoLista[]) => void;
  estados?: Record<string, EstadoSubida>;
  deshabilitado?: boolean;
  /** Cuántas fotos más se pueden agregar. */
  disponibles: number;
};

const claseBoton =
  "flex min-h-14 flex-1 items-center justify-center gap-2 rounded-xl border-2 border-dashed border-input bg-background px-3 text-base font-medium outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50";

export const claseBotonIcono =
  "flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-40";

/**
 * Siempre DOS opciones: "Tomar foto" (cámara trasera) y "Elegir de la galería"
 * (varias a la vez). Cada foto se comprime a JPEG antes de subir, lleva pie
 * opcional y se puede subir o bajar en el orden.
 */
export function SelectorFotos({ fotos, onCambio, estados = {}, deshabilitado, disponibles }: Props) {
  const camara = useRef<HTMLInputElement>(null);
  const galeria = useRef<HTMLInputElement>(null);
  const [preparando, setPreparando] = useState(0);
  const [errores, setErrores] = useState<string[]>([]);

  const lleno = disponibles <= 0;

  async function agregar(lista: FileList | null, input: HTMLInputElement | null) {
    let nuevos = Array.from(lista ?? []);
    if (input) input.value = ""; // permite volver a elegir la misma foto
    if (nuevos.length === 0) return;
    const fallas: string[] = [];
    if (nuevos.length > disponibles) {
      fallas.push(`Solo puedes agregar ${disponibles} foto${disponibles === 1 ? "" : "s"} más a esta actividad.`);
      nuevos = nuevos.slice(0, Math.max(0, disponibles));
    }
    setErrores([]);
    setPreparando((n) => n + nuevos.length);
    const listas: FotoLista[] = [];
    for (const archivo of nuevos) {
      try {
        listas.push(await prepararFoto(archivo));
      } catch (e) {
        fallas.push(e instanceof ErrorFoto ? e.message : `No pudimos leer "${archivo.name}".`);
      } finally {
        setPreparando((n) => n - 1);
      }
    }
    if (listas.length > 0) onCambio([...fotos, ...listas]);
    setErrores(fallas);
  }

  function quitar(clave: string) {
    const quitada = fotos.find((f) => f.clave === clave);
    if (quitada) liberarFoto(quitada);
    onCambio(fotos.filter((f) => f.clave !== clave));
  }

  function mover(indice: number, delta: -1 | 1) {
    const destino = indice + delta;
    if (destino < 0 || destino >= fotos.length) return;
    const copia = [...fotos];
    [copia[indice], copia[destino]] = [copia[destino]!, copia[indice]!];
    onCambio(copia);
  }

  function cambiarPie(clave: string, pie: string) {
    onCambio(fotos.map((f) => (f.clave === clave ? { ...f, pie } : f)));
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-3">
        <button
          type="button"
          className={claseBoton}
          onClick={() => camara.current?.click()}
          disabled={deshabilitado || lleno}
        >
          <Camera className="size-6" aria-hidden="true" />
          Tomar foto
        </button>
        <button
          type="button"
          className={claseBoton}
          onClick={() => galeria.current?.click()}
          disabled={deshabilitado || lleno}
        >
          <Images className="size-6" aria-hidden="true" />
          <span className="leading-tight">Elegir de la galería</span>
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
        accept="image/*"
        multiple
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => void agregar(e.currentTarget.files, e.currentTarget)}
      />

      {lleno ? (
        <p className="text-sm text-muted-foreground">Llegaste al máximo de fotos para esta actividad.</p>
      ) : null}

      {preparando > 0 ? (
        <p className="flex items-center gap-2 text-base text-muted-foreground" role="status">
          <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
          Preparando {preparando === 1 ? "la foto" : `${preparando} fotos`}…
        </p>
      ) : null}

      {errores.length > 0 ? (
        <ul role="alert" className="flex flex-col gap-1 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {errores.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      ) : null}

      {fotos.length > 0 ? (
        <ol className="flex flex-col gap-2">
          {fotos.map((f, i) => {
            const subida = estados[f.clave];
            const fija = subida?.estado === "subido" || subida?.estado === "subiendo";
            return (
              <li
                key={f.clave}
                className={cn(
                  "flex flex-col gap-2 rounded-xl p-2 ring-1 ring-foreground/10",
                  subida?.estado === "error" && "ring-destructive/50",
                )}
              >
                <div className="flex items-center gap-3">
                  {f.vistaPrevia ? (
                    // eslint-disable-next-line @next/next/no-img-element -- vista previa local (blob:)
                    <img src={f.vistaPrevia} alt="" className="size-20 shrink-0 rounded-lg object-cover" />
                  ) : (
                    <span className="flex size-20 shrink-0 items-center justify-center rounded-lg bg-muted">
                      <ImageIcon className="size-7 text-muted-foreground" aria-hidden="true" />
                    </span>
                  )}
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <p className="text-sm font-medium">Foto {i + 1}</p>
                    <p className="text-xs text-muted-foreground">{(f.archivo.size / 1024).toFixed(0)} KB</p>
                    {subida?.estado === "subiendo" ? (
                      <p className="flex items-center gap-1 text-sm text-muted-foreground">
                        <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> Subiendo…
                      </p>
                    ) : subida?.estado === "subido" ? (
                      <p className="flex items-center gap-1 text-sm text-emerald-800">
                        <CheckCircle2 className="size-4" aria-hidden="true" /> Subida
                      </p>
                    ) : subida?.estado === "error" ? (
                      <p className="flex items-start gap-1 text-sm text-destructive">
                        <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> {subida.error}
                      </p>
                    ) : null}
                  </div>
                  {!fija ? (
                    <div className="flex shrink-0 flex-col">
                      <button
                        type="button"
                        onClick={() => quitar(f.clave)}
                        disabled={deshabilitado}
                        className={cn(claseBotonIcono, "hover:text-destructive")}
                        aria-label={`Quitar foto ${i + 1}`}
                      >
                        <X className="size-5" aria-hidden="true" />
                      </button>
                    </div>
                  ) : null}
                </div>
                {!fija ? (
                  <div className="flex items-center gap-1">
                    <label className="min-w-0 flex-1">
                      <span className="sr-only">Pie de la foto {i + 1}</span>
                      <input
                        type="text"
                        value={f.pie}
                        maxLength={MAX_PIE}
                        disabled={deshabilitado}
                        placeholder="Pie de foto (opcional). Ej. Antes"
                        onChange={(e) => cambiarPie(f.clave, e.currentTarget.value)}
                        className={claseCampo}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => mover(i, -1)}
                      disabled={deshabilitado || i === 0}
                      className={claseBotonIcono}
                      aria-label={`Subir foto ${i + 1}`}
                    >
                      <ArrowUp className="size-5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => mover(i, 1)}
                      disabled={deshabilitado || i === fotos.length - 1}
                      className={claseBotonIcono}
                      aria-label={`Bajar foto ${i + 1}`}
                    >
                      <ArrowDown className="size-5" aria-hidden="true" />
                    </button>
                  </div>
                ) : f.pie ? (
                  <p className="px-1 text-sm text-muted-foreground">{f.pie}</p>
                ) : null}
              </li>
            );
          })}
        </ol>
      ) : null}
    </div>
  );
}
