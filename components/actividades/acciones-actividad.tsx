"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ChevronLeft, ChevronRight, ExternalLink, FileText, LoaderCircle, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { rutaActividades } from "@/lib/actividades/reglas";
import { eliminarActividad } from "@/app/(app)/[condominio]/actividades/actions";

const SIN_SENAL = "No pudimos conectar. Revisa tu señal e inténtalo de nuevo.";

/** "Eliminar" con confirmación. Borra primero las fotos y luego la actividad. */
export function BotonEliminarActividad({
  condominioId,
  actividadId,
  titulo,
}: {
  condominioId: string;
  actividadId: string;
  titulo: string;
}) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();

  function confirmar() {
    setError(null);
    iniciar(async () => {
      const r = await eliminarActividad(condominioId, actividadId).catch(() => null);
      if (!r || !r.ok) {
        setError(r?.error ?? SIN_SENAL);
        return;
      }
      setAbierto(false);
      toast.success("Actividad eliminada");
      router.replace(rutaActividades(condominioId, r.datos.periodoId));
    });
  }

  return (
    <>
      <Button
        type="button"
        variant="destructive"
        onClick={() => setAbierto(true)}
        className="h-12 flex-1 gap-2 text-base"
      >
        <Trash2 className="size-5" aria-hidden="true" />
        Eliminar
      </Button>
      <Dialog open={abierto} onOpenChange={(v) => !pendiente && setAbierto(v)}>
        <DialogContent showCloseButton={false} className="gap-4">
          <DialogHeader>
            <DialogTitle className="text-lg">¿Eliminar esta actividad?</DialogTitle>
            <DialogDescription className="text-base">
              Se borrará “{titulo}” junto con todas sus fotos. Esto no se puede deshacer.
            </DialogDescription>
          </DialogHeader>
          {error ? (
            <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-base text-destructive">
              {error}
            </p>
          ) : null}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setAbierto(false)}
              disabled={pendiente}
              className="h-12 text-base"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={confirmar}
              disabled={pendiente}
              className="h-12 gap-2 bg-destructive text-base text-white hover:bg-destructive/90"
            >
              {pendiente ? <LoaderCircle className="size-5 animate-spin" aria-hidden="true" /> : null}
              Sí, eliminar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export type FotoGaleria = {
  id: string;
  url: string | null;
  pie: string | null;
  esImagen: boolean;
  nombre: string;
};

/** Galería en cuadrícula; tocar una foto la amplía a pantalla completa. */
export function GaleriaActividad({ fotos }: { fotos: FotoGaleria[] }) {
  const [abierta, setAbierta] = useState<number | null>(null);
  const imagenes = fotos.filter((f) => f.esImagen && f.url);
  const actual = abierta !== null ? imagenes[abierta] : undefined;

  function mover(delta: number) {
    if (abierta === null || imagenes.length === 0) return;
    setAbierta((abierta + delta + imagenes.length) % imagenes.length);
  }

  return (
    <>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {fotos.map((f, i) => {
          const indice = imagenes.indexOf(f);
          return (
            <li key={f.id} className="flex flex-col gap-1">
              {f.esImagen && f.url ? (
                <button
                  type="button"
                  onClick={() => setAbierta(indice)}
                  className="overflow-hidden rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                  aria-label={`Ampliar foto ${i + 1}${f.pie ? `: ${f.pie}` : ""}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- URL firmada temporal de Storage */}
                  <img src={f.url} alt="" className="aspect-square w-full object-cover" loading="lazy" />
                </button>
              ) : (
                <a
                  href={f.url ?? undefined}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-disabled={!f.url}
                  className="flex aspect-square w-full flex-col items-center justify-center gap-2 rounded-xl bg-muted p-2 text-center text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <FileText className="size-8 text-muted-foreground" aria-hidden="true" />
                  <span className="line-clamp-2 break-all">{f.nombre}</span>
                  {f.url ? (
                    <span className="flex items-center gap-1 text-primary">
                      Abrir <ExternalLink className="size-3.5" aria-hidden="true" />
                    </span>
                  ) : (
                    <span className="text-muted-foreground">No disponible</span>
                  )}
                </a>
              )}
              {f.pie ? <p className="px-1 text-sm text-muted-foreground">{f.pie}</p> : null}
            </li>
          );
        })}
      </ul>

      <Dialog open={abierta !== null} onOpenChange={(v) => !v && setAbierta(null)}>
        <DialogContent
          showCloseButton={false}
          className="flex h-[100dvh] max-h-none w-screen max-w-none flex-col gap-0 rounded-none border-0 bg-black p-0 ring-0 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] text-white sm:max-w-none"
        >
          <DialogHeader className="flex flex-row items-center justify-between gap-2 px-2 py-1">
            <DialogTitle className="px-2 text-base font-medium text-white">
              Foto {abierta !== null ? abierta + 1 : ""} de {imagenes.length}
            </DialogTitle>
            <DialogDescription className="sr-only">Foto ampliada de la actividad</DialogDescription>
            <button
              type="button"
              onClick={() => setAbierta(null)}
              className="flex size-12 items-center justify-center rounded-full outline-none hover:bg-white/10 focus-visible:ring-3 focus-visible:ring-white/50"
              aria-label="Cerrar"
            >
              <X className="size-7" aria-hidden="true" />
            </button>
          </DialogHeader>
          <div className="relative flex min-h-0 flex-1 items-center justify-center">
            {actual?.url ? (
              // eslint-disable-next-line @next/next/no-img-element -- URL firmada temporal de Storage
              <img src={actual.url} alt={actual.pie ?? "Foto de la actividad"} className="max-h-full max-w-full object-contain" />
            ) : null}
            {imagenes.length > 1 ? (
              <>
                <button
                  type="button"
                  onClick={() => mover(-1)}
                  className="absolute left-2 flex size-12 items-center justify-center rounded-full bg-black/50 outline-none focus-visible:ring-3 focus-visible:ring-white/50"
                  aria-label="Foto anterior"
                >
                  <ChevronLeft className="size-7" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => mover(1)}
                  className="absolute right-2 flex size-12 items-center justify-center rounded-full bg-black/50 outline-none focus-visible:ring-3 focus-visible:ring-white/50"
                  aria-label="Foto siguiente"
                >
                  <ChevronRight className="size-7" aria-hidden="true" />
                </button>
              </>
            ) : null}
          </div>
          {actual?.pie ? <p className="px-4 py-3 text-center text-base">{actual.pie}</p> : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
