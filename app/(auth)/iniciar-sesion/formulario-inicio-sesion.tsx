"use client";

import { useActionState, useState } from "react";
import { Eye, EyeOff, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { iniciarSesion } from "./actions";
import {
  erroresPorCampo,
  esquemaInicioSesion,
  type ErroresCampos,
  type EstadoInicioSesion,
} from "@/lib/validaciones/auth";

const estadoInicial: EstadoInicioSesion = {};

export function FormularioInicioSesion() {
  const [estado, accion, enviando] = useActionState(iniciarSesion, estadoInicial);
  const [erroresLocales, setErroresLocales] = useState<ErroresCampos | null>(null);
  const [verContrasena, setVerContrasena] = useState(false);

  // Los errores del navegador (al tocar "Entrar") mandan sobre los del servidor.
  const errores = erroresLocales ?? estado.campos ?? {};

  function validarAntesDeEnviar(evento: React.FormEvent<HTMLFormElement>) {
    const datos = new FormData(evento.currentTarget);
    const resultado = esquemaInicioSesion.safeParse({
      correo: datos.get("correo") ?? "",
      contrasena: datos.get("contrasena") ?? "",
    });
    if (!resultado.success) {
      evento.preventDefault();
      setErroresLocales(erroresPorCampo(resultado.error));
      return;
    }
    setErroresLocales(null);
  }

  return (
    <form
      action={accion}
      onSubmit={validarAntesDeEnviar}
      noValidate
      className="flex flex-col gap-5"
    >
      {estado.error && !erroresLocales ? (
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
          // `key` vuelve a montar el campo con el correo que ya había escrito,
          // porque React limpia el formulario después de enviarlo.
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
          aria-invalid={errores.correo ? true : undefined}
          aria-describedby={errores.correo ? "correo-error" : undefined}
          className="h-12 px-3 text-base md:text-base"
          required
        />
        {errores.correo ? (
          <p id="correo-error" className="text-sm text-destructive">
            {errores.correo}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="contrasena" className="text-base">
          Contraseña
        </Label>
        <div className="relative">
          <Input
            id="contrasena"
            name="contrasena"
            type={verContrasena ? "text" : "password"}
            autoComplete="current-password"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            aria-invalid={errores.contrasena ? true : undefined}
            aria-describedby={errores.contrasena ? "contrasena-error" : undefined}
            className="h-12 pr-12 pl-3 text-base md:text-base"
            required
          />
          <button
            type="button"
            onClick={() => setVerContrasena((v) => !v)}
            className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-lg text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
            aria-label={verContrasena ? "Ocultar contraseña" : "Mostrar contraseña"}
            aria-pressed={verContrasena}
          >
            {verContrasena ? (
              <EyeOff className="size-5" aria-hidden="true" />
            ) : (
              <Eye className="size-5" aria-hidden="true" />
            )}
          </button>
        </div>
        {errores.contrasena ? (
          <p id="contrasena-error" className="text-sm text-destructive">
            {errores.contrasena}
          </p>
        ) : null}
      </div>

      <Button
        type="submit"
        disabled={enviando}
        className="mt-2 h-12 w-full gap-2 text-base"
      >
        {enviando ? (
          <>
            <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
            Entrando…
          </>
        ) : (
          "Entrar"
        )}
      </Button>
    </form>
  );
}
