"use client";

import { useSearchParams } from "next/navigation";

/** Aviso cuando el enlace del correo (invitación o recuperación) ya no sirve. */
export function AvisoEnlace() {
  const params = useSearchParams();
  if (params.get("error") !== "enlace") return null;
  return (
    <p
      role="alert"
      className="mb-4 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-base text-destructive"
    >
      Ese enlace ya venció o ya se usó. Toca “¿Olvidaste tu contraseña?” para recibir uno nuevo, o pide al
      administrador que te invite otra vez.
    </p>
  );
}
