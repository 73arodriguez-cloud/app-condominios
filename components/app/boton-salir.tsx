"use client";

import { useFormStatus } from "react-dom";
import { LoaderCircle, LogOut } from "lucide-react";
import { cn } from "@/lib/utils";
import { cerrarSesion } from "@/app/(auth)/salir/actions";

function BotonInterno({ className, conIcono }: { className?: string; conIcono: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={className}>
      {conIcono ? (
        pending ? (
          <LoaderCircle className="size-5 shrink-0 animate-spin" aria-hidden="true" />
        ) : (
          <LogOut className="size-5 shrink-0" aria-hidden="true" />
        )
      ) : null}
      <span>{pending ? "Saliendo…" : "Salir"}</span>
    </button>
  );
}

/** Botón "Salir" que cierra la sesión (Server Action). */
export function BotonSalir({
  className,
  conIcono = true,
}: {
  className?: string;
  conIcono?: boolean;
}) {
  return (
    <form action={cerrarSesion} className="contents">
      <BotonInterno
        conIcono={conIcono}
        className={cn(
          "flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60",
          className,
        )}
      />
    </form>
  );
}
