"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, LoaderCircle, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  SelectorComprobantes,
  type EstadoSubida,
} from "@/components/movimientos/selector-comprobantes";
import { liberarVistaPrevia, subirComprobante, type ArchivoListo } from "@/lib/movimientos/archivos";
import { rutaMovimientos } from "@/lib/movimientos/reglas";
import {
  eliminarComprobante,
  eliminarMovimiento,
  marcarRevisadoDuplicado,
} from "@/app/(app)/[condominio]/movimientos/actions";

const SIN_SENAL = "No pudimos conectar. Revisa tu señal e inténtalo de nuevo.";

/** Botón "Eliminar" con confirmación. Borra primero los archivos y luego el movimiento. */
export function BotonEliminarMovimiento({
  condominioId,
  movimientoId,
  descripcion,
  etiqueta = "Eliminar",
  className,
}: {
  condominioId: string;
  movimientoId: string;
  descripcion: string;
  etiqueta?: string;
  className?: string;
}) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();

  function confirmar() {
    setError(null);
    iniciar(async () => {
      const r = await eliminarMovimiento(condominioId, movimientoId).catch(() => null);
      if (!r || !r.ok) {
        setError(r?.error ?? SIN_SENAL);
        return;
      }
      setAbierto(false);
      toast.success("Movimiento eliminado");
      router.replace(rutaMovimientos(condominioId, { periodo: r.datos.periodoId }));
    });
  }

  return (
    <>
      <Button
        type="button"
        variant="destructive"
        onClick={() => setAbierto(true)}
        className={className ?? "h-12 flex-1 gap-2 text-base"}
      >
        <Trash2 className="size-5" aria-hidden="true" />
        {etiqueta}
      </Button>
      <Dialog open={abierto} onOpenChange={(v) => !pendiente && setAbierto(v)}>
        <DialogContent showCloseButton={false} className="gap-4">
          <DialogHeader>
            <DialogTitle className="text-lg">¿Eliminar este movimiento?</DialogTitle>
            <DialogDescription className="text-base">
              Se borrará “{descripcion}” junto con sus comprobantes. Esto no se puede deshacer.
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

/** "Es correcto": quita la marca de posible duplicado. */
export function BotonEsCorrecto({ condominioId, movimientoId }: { condominioId: string; movimientoId: string }) {
  const router = useRouter();
  const [pendiente, iniciar] = useTransition();
  return (
    <Button
      type="button"
      variant="outline"
      disabled={pendiente}
      className="h-12 flex-1 gap-2 bg-background text-base"
      onClick={() =>
        iniciar(async () => {
          const r = await marcarRevisadoDuplicado(condominioId, movimientoId).catch(() => null);
          if (!r || !r.ok) {
            toast.error(r?.error ?? SIN_SENAL);
            return;
          }
          toast.success("Listo: marcado como correcto");
          router.refresh();
        })
      }
    >
      {pendiente ? (
        <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
      ) : (
        <CheckCircle2 className="size-5" aria-hidden="true" />
      )}
      Es correcto
    </Button>
  );
}

/** Quitar un comprobante (borra el archivo y su registro). */
export function BotonQuitarComprobante({
  condominioId,
  comprobanteId,
  nombre,
}: {
  condominioId: string;
  comprobanteId: string;
  nombre: string;
}) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [pendiente, iniciar] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className="flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-none hover:bg-muted hover:text-destructive focus-visible:ring-3 focus-visible:ring-ring/50"
        aria-label={`Quitar ${nombre}`}
      >
        <Trash2 className="size-5" aria-hidden="true" />
      </button>
      <Dialog open={abierto} onOpenChange={(v) => !pendiente && setAbierto(v)}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle className="text-lg">¿Quitar este comprobante?</DialogTitle>
            <DialogDescription className="text-base">
              Se borrará el archivo “{nombre}”. Esto no se puede deshacer.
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
              disabled={pendiente}
              className="h-12 gap-2 bg-destructive text-base text-white hover:bg-destructive/90"
              onClick={() =>
                iniciar(async () => {
                  setError(null);
                  const r = await eliminarComprobante(condominioId, comprobanteId).catch(() => null);
                  if (!r || !r.ok) {
                    setError(r?.error ?? SIN_SENAL);
                    return;
                  }
                  setAbierto(false);
                  toast.success("Comprobante quitado");
                  router.refresh();
                })
              }
            >
              {pendiente ? <LoaderCircle className="size-5 animate-spin" aria-hidden="true" /> : null}
              Sí, quitar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Agregar uno o más comprobantes a un movimiento ya guardado. */
export function AgregarComprobantes({ condominioId, movimientoId }: { condominioId: string; movimientoId: string }) {
  const router = useRouter();
  const [archivos, setArchivos] = useState<ArchivoListo[]>([]);
  const [estados, setEstados] = useState<Record<string, EstadoSubida>>({});
  const [subiendo, setSubiendo] = useState(false);

  async function subir() {
    setSubiendo(true);
    const pendientes = archivos.filter((a) => estados[a.clave]?.estado !== "subido");
    let fallas = 0;
    for (const a of pendientes) {
      setEstados((e) => ({ ...e, [a.clave]: { estado: "subiendo" } }));
      try {
        await subirComprobante(condominioId, movimientoId, a);
        setEstados((e) => ({ ...e, [a.clave]: { estado: "subido" } }));
      } catch (err) {
        fallas += 1;
        const mensaje = err instanceof Error ? err.message : "No se pudo subir.";
        setEstados((e) => ({ ...e, [a.clave]: { estado: "error", error: mensaje } }));
      }
    }
    setSubiendo(false);
    if (fallas === 0) {
      archivos.forEach(liberarVistaPrevia);
      setArchivos([]);
      setEstados({});
      toast.success(pendientes.length === 1 ? "Comprobante agregado" : "Comprobantes agregados");
    } else {
      toast.error("Algún archivo no se subió. Toca “Reintentar”.");
    }
    router.refresh();
  }

  const hayErrores = Object.values(estados).some((e) => e.estado === "error");

  return (
    <div className="flex flex-col gap-3">
      <SelectorComprobantes
        archivos={archivos}
        onCambio={setArchivos}
        estados={estados}
        deshabilitado={subiendo}
      />
      {archivos.length > 0 ? (
        <Button type="button" onClick={() => void subir()} disabled={subiendo} className="h-12 gap-2 text-base">
          {subiendo ? (
            <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
          ) : (
            <Upload className="size-5" aria-hidden="true" />
          )}
          {subiendo ? "Subiendo…" : hayErrores ? "Reintentar" : "Subir comprobante"}
        </Button>
      ) : null}
    </div>
  );
}
