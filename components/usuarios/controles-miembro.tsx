"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { LoaderCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { claseCampo } from "@/components/movimientos/clases";
import { AvisoError, SIN_SENAL } from "@/components/configuracion/comunes";
import { NOMBRE_ROL, ROLES, type Rol } from "@/lib/auth/roles";
import { cambiarActivoMiembro, cambiarRolMiembro } from "@/app/(app)/[condominio]/usuarios/actions";

/** Cambiar rol y activar/desactivar a un miembro (no aplica a uno mismo). */
export function ControlesMiembro({
  condominioId,
  membresiaId,
  nombre,
  rol,
  activo,
}: {
  condominioId: string;
  membresiaId: string;
  nombre: string;
  rol: Rol;
  activo: boolean;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [confirmar, setConfirmar] = useState(false);
  const [pendiente, iniciar] = useTransition();

  function ejecutar(accion: () => Promise<{ ok: boolean; error?: string }>, exito: string, alTerminar?: () => void) {
    setError(null);
    iniciar(async () => {
      const res = await accion().catch(() => null);
      if (!res || !res.ok) {
        setError(res?.error ?? SIN_SENAL);
        alTerminar?.();
        return;
      }
      toast.success(exito);
      alTerminar?.();
      router.refresh();
    });
  }

  const idRol = `rol-${membresiaId}`;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <label htmlFor={idRol} className="sr-only">
          Rol de {nombre}
        </label>
        <select
          id={idRol}
          value={rol}
          disabled={pendiente || !activo}
          onChange={(e) => {
            const nuevo = e.currentTarget.value as Rol;
            ejecutar(() => cambiarRolMiembro(condominioId, membresiaId, nuevo), `Ahora ${nombre} es ${NOMBRE_ROL[nuevo]}.`);
          }}
          className={cn(claseCampo, "h-11 flex-1")}
        >
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {NOMBRE_ROL[r]}
            </option>
          ))}
        </select>
        <button
          type="button"
          disabled={pendiente}
          onClick={() =>
            activo
              ? setConfirmar(true)
              : ejecutar(() => cambiarActivoMiembro(condominioId, membresiaId, true), `${nombre} tiene acceso de nuevo.`)
          }
          className={cn(
            "flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-3 text-base font-medium ring-1 ring-foreground/15 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60",
            activo ? "text-destructive" : "text-foreground",
          )}
        >
          {pendiente ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : null}
          {activo ? "Quitar acceso" : "Dar acceso"}
        </button>
      </div>
      <AvisoError mensaje={error} />

      <Dialog open={confirmar} onOpenChange={(v) => !pendiente && setConfirmar(v)}>
        <DialogContent showCloseButton={false} className="gap-4">
          <DialogHeader>
            <DialogTitle className="text-lg">¿Quitar el acceso a {nombre}?</DialogTitle>
            <DialogDescription className="text-base">
              Ya no podrá entrar a este condominio. Lo que registró se conserva y puedes devolverle el acceso
              cuando quieras.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={pendiente}
              onClick={() => setConfirmar(false)}
              className="h-12 text-base"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={pendiente}
              onClick={() =>
                ejecutar(
                  () => cambiarActivoMiembro(condominioId, membresiaId, false),
                  `Se quitó el acceso a ${nombre}.`,
                  () => setConfirmar(false),
                )
              }
              className="h-12 gap-2 text-base"
            >
              {pendiente ? <LoaderCircle className="size-5 animate-spin" aria-hidden="true" /> : null}
              Quitar acceso
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
