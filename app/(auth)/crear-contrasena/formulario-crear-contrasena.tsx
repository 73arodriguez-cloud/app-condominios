"use client";

import { useActionState, useState } from "react";
import { Eye, EyeOff, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { crearContrasena } from "./actions";
import {
  erroresDeContrasena,
  esquemaCrearContrasena,
  type EstadoContrasena,
} from "@/lib/validaciones/auth";

const estadoInicial: EstadoContrasena = {};

export function FormularioCrearContrasena() {
  const [estado, accion, enviando] = useActionState(crearContrasena, estadoInicial);
  const [erroresLocales, setErroresLocales] = useState<EstadoContrasena["campos"] | null>(null);
  const [ver, setVer] = useState(false);
  const errores = erroresLocales ?? estado.campos ?? {};

  function validarAntesDeEnviar(evento: React.FormEvent<HTMLFormElement>) {
    const datos = new FormData(evento.currentTarget);
    const r = esquemaCrearContrasena.safeParse({
      contrasena: String(datos.get("contrasena") ?? ""),
      confirmacion: String(datos.get("confirmacion") ?? ""),
    });
    if (!r.success) {
      evento.preventDefault();
      setErroresLocales(erroresDeContrasena(r.error));
      return;
    }
    setErroresLocales(null);
  }

  return (
    <form action={accion} onSubmit={validarAntesDeEnviar} noValidate className="flex flex-col gap-5">
      {estado.error && !erroresLocales ? (
        <p
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-base text-destructive"
        >
          {estado.error}
        </p>
      ) : null}

      <CampoContrasena
        id="contrasena"
        etiqueta="Contraseña nueva"
        ayuda="Mínimo 8 caracteres."
        ver={ver}
        onVer={() => setVer((v) => !v)}
        error={errores.contrasena}
      />
      <CampoContrasena
        id="confirmacion"
        etiqueta="Escríbela otra vez"
        ver={ver}
        onVer={() => setVer((v) => !v)}
        error={errores.confirmacion}
      />

      <Button type="submit" disabled={enviando} className="mt-2 h-12 w-full gap-2 text-base">
        {enviando ? (
          <>
            <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
            Guardando…
          </>
        ) : (
          "Guardar y entrar"
        )}
      </Button>
    </form>
  );
}

function CampoContrasena({
  id,
  etiqueta,
  ayuda,
  ver,
  onVer,
  error,
}: {
  id: "contrasena" | "confirmacion";
  etiqueta: string;
  ayuda?: string;
  ver: boolean;
  onVer: () => void;
  error?: string;
}) {
  const descripcion = error ? `${id}-error` : ayuda ? `${id}-ayuda` : undefined;
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id} className="text-base">
        {etiqueta}
      </Label>
      <div className="relative">
        <Input
          id={id}
          name={id}
          type={ver ? "text" : "password"}
          autoComplete="new-password"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          aria-invalid={error ? true : undefined}
          aria-describedby={descripcion}
          className="h-12 pr-12 pl-3 text-base md:text-base"
          required
          minLength={8}
        />
        <button
          type="button"
          onClick={onVer}
          className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-lg text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
          aria-label={ver ? "Ocultar contraseña" : "Mostrar contraseña"}
          aria-pressed={ver}
        >
          {ver ? <EyeOff className="size-5" aria-hidden="true" /> : <Eye className="size-5" aria-hidden="true" />}
        </button>
      </div>
      {error ? (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      ) : ayuda ? (
        <p id={`${id}-ayuda`} className="text-sm text-muted-foreground">
          {ayuda}
        </p>
      ) : null}
    </div>
  );
}
