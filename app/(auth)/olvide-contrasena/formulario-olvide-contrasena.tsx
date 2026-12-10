"use client";

import { useActionState, useState } from "react";
import { LoaderCircle, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { pedirEnlaceContrasena } from "./actions";
import {
  erroresDeContrasena,
  esquemaOlvideContrasena,
  type EstadoContrasena,
} from "@/lib/validaciones/auth";

const estadoInicial: EstadoContrasena = {};

export function FormularioOlvideContrasena() {
  const [estado, accion, enviando] = useActionState(pedirEnlaceContrasena, estadoInicial);
  const [errorLocal, setErrorLocal] = useState<string | null>(null);
  const errorCorreo = errorLocal ?? estado.campos?.correo;

  function validarAntesDeEnviar(evento: React.FormEvent<HTMLFormElement>) {
    const datos = new FormData(evento.currentTarget);
    const r = esquemaOlvideContrasena.safeParse({ correo: String(datos.get("correo") ?? "") });
    if (!r.success) {
      evento.preventDefault();
      setErrorLocal(erroresDeContrasena(r.error)?.correo ?? "Escribe tu correo.");
      return;
    }
    setErrorLocal(null);
  }

  return (
    <form action={accion} onSubmit={validarAntesDeEnviar} noValidate className="flex flex-col gap-5">
      {estado.aviso && !errorLocal ? (
        <p
          role="status"
          className="flex gap-3 rounded-lg border border-emerald-600/30 bg-emerald-50 px-4 py-3 text-base text-emerald-900"
        >
          <MailCheck className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          {estado.aviso}
        </p>
      ) : null}
      {estado.error && !errorLocal ? (
        <p
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-base text-destructive"
        >
          {estado.error}
        </p>
      ) : null}

      <div className="flex flex-col gap-2">
        <Label htmlFor="correo" className="text-base">
          Correo
        </Label>
        <Input
          key={estado.correo ?? ""}
          id="correo"
          name="correo"
          type="email"
          inputMode="email"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          defaultValue={estado.correo ?? ""}
          placeholder="tucorreo@ejemplo.com"
          aria-invalid={errorCorreo ? true : undefined}
          aria-describedby={errorCorreo ? "correo-error" : undefined}
          className="h-12 px-3 text-base md:text-base"
          required
        />
        {errorCorreo ? (
          <p id="correo-error" className="text-sm text-destructive">
            {errorCorreo}
          </p>
        ) : null}
      </div>

      <Button type="submit" disabled={enviando} className="mt-2 h-12 w-full gap-2 text-base">
        {enviando ? (
          <>
            <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
            Enviando…
          </>
        ) : (
          "Enviarme el enlace"
        )}
      </Button>
    </form>
  );
}
