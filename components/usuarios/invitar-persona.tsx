"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { LoaderCircle, UserPlus } from "lucide-react";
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
import { AvisoError, ErrorCampo, SIN_SENAL } from "@/components/configuracion/comunes";
import { NOMBRE_ROL, ROLES, type Rol } from "@/lib/auth/roles";
import {
  DESCRIPCION_ROL,
  esquemaInvitacion,
  MENSAJE_INVITACION,
} from "@/lib/validaciones/configuracion";
import { erroresDeCampos } from "@/lib/validaciones/movimientos";
import { invitarPersona } from "@/app/(app)/[condominio]/usuarios/actions";

/** Botón "Invitar persona" (fijo al alcance del pulgar en celular) con su formulario. */
export function InvitarPersona({ condominioId }: { condominioId: string }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [nombre, setNombre] = useState("");
  const [correo, setCorreo] = useState("");
  const [rol, setRol] = useState<Rol>("capturista");
  const [campos, setCampos] = useState<Partial<Record<string, string>>>({});
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();

  function limpiar() {
    setNombre("");
    setCorreo("");
    setRol("capturista");
    setCampos({});
    setError(null);
  }

  function enviar(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const datos = { nombre, correo, rol };
    const r = esquemaInvitacion.safeParse(datos);
    if (!r.success) {
      setCampos(erroresDeCampos(r.error));
      return;
    }
    setCampos({});
    iniciar(async () => {
      const res = await invitarPersona(condominioId, datos).catch(() => null);
      if (!res || !res.ok) {
        setError(res?.error ?? SIN_SENAL);
        if (res && !res.ok && res.campos) setCampos(res.campos);
        return;
      }
      toast.success(MENSAJE_INVITACION, { duration: 7000 });
      setAbierto(false);
      limpiar();
      router.refresh();
    });
  }

  return (
    <>
      {/* Celular: barra fija arriba de la barra inferior. Computadora: botón normal. */}
      <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 px-4 pb-3 md:static md:p-0">
        <Button
          type="button"
          onClick={() => setAbierto(true)}
          className="h-12 w-full gap-2 text-base shadow-lg md:w-auto md:px-6 md:shadow-none"
        >
          <UserPlus className="size-5" aria-hidden="true" />
          Invitar persona
        </Button>
      </div>

      <Dialog
        open={abierto}
        onOpenChange={(v) => {
          if (pendiente) return;
          setAbierto(v);
          if (!v) limpiar();
        }}
      >
        <DialogContent showCloseButton={false} className="max-h-[90dvh] gap-4 overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-lg">Invitar persona</DialogTitle>
            <DialogDescription className="text-base">
              Si no tiene cuenta, le llegará un correo para entrar a la app.
            </DialogDescription>
          </DialogHeader>

          <form id="form-invitar" onSubmit={enviar} noValidate className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <label htmlFor="invitar-nombre" className="text-base font-medium">
                Nombre
              </label>
              <input
                id="invitar-nombre"
                type="text"
                autoComplete="off"
                autoCapitalize="words"
                value={nombre}
                onChange={(e) => setNombre(e.currentTarget.value)}
                aria-invalid={campos.nombre ? true : undefined}
                aria-describedby={campos.nombre ? "invitar-nombre-error" : undefined}
                className={claseCampo}
              />
              <ErrorCampo id="invitar-nombre-error" mensaje={campos.nombre} />
            </div>

            <div className="flex flex-col gap-2">
              <label htmlFor="invitar-correo" className="text-base font-medium">
                Correo
              </label>
              <input
                id="invitar-correo"
                type="email"
                inputMode="email"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                value={correo}
                onChange={(e) => setCorreo(e.currentTarget.value)}
                aria-invalid={campos.correo ? true : undefined}
                aria-describedby={campos.correo ? "invitar-correo-error" : undefined}
                className={claseCampo}
              />
              <ErrorCampo id="invitar-correo-error" mensaje={campos.correo} />
            </div>

            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-base font-medium">Rol</legend>
              {ROLES.map((r) => (
                <label
                  key={r}
                  className="flex min-h-14 cursor-pointer items-start gap-3 rounded-xl p-3 ring-1 ring-foreground/15 has-[:checked]:bg-primary/5 has-[:checked]:ring-2 has-[:checked]:ring-primary"
                >
                  <input
                    type="radio"
                    name="invitar-rol"
                    value={r}
                    checked={rol === r}
                    onChange={() => setRol(r)}
                    className="mt-1 size-5 shrink-0 accent-primary"
                  />
                  <span className="flex flex-col">
                    <span className="text-base font-medium">{NOMBRE_ROL[r]}</span>
                    <span className="text-sm text-muted-foreground">{DESCRIPCION_ROL[r]}</span>
                  </span>
                </label>
              ))}
              <ErrorCampo id="invitar-rol-error" mensaje={campos.rol} />
            </fieldset>

            <AvisoError mensaje={error} />
          </form>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={pendiente}
              onClick={() => {
                setAbierto(false);
                limpiar();
              }}
              className="h-12 text-base"
            >
              Cancelar
            </Button>
            <Button type="submit" form="form-invitar" disabled={pendiente} className="h-12 gap-2 text-base">
              {pendiente ? <LoaderCircle className="size-5 animate-spin" aria-hidden="true" /> : null}
              Invitar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
