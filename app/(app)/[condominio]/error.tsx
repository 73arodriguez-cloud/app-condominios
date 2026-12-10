"use client";

import { useEffect } from "react";
import { RotateCw, Info } from "lucide-react";
import { Button } from "@/components/ui/button";

// Pantalla amable si algo falla al cargar (por ejemplo, se fue la señal a medio camino).
export default function ErrorCondominio({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-5 px-6 py-10 text-center">
      <div className="flex size-16 items-center justify-center rounded-full bg-muted">
        <Info className="size-8 text-muted-foreground" aria-hidden="true" />
      </div>
      <div className="flex max-w-sm flex-col gap-2">
        <h1 className="text-xl font-semibold">No pudimos cargar esta pantalla</h1>
        <p className="text-base text-muted-foreground">
          Puede ser la señal. Lo que ya guardaste está a salvo. Inténtalo de nuevo.
        </p>
      </div>
      <Button
        type="button"
        onClick={() => retry()}
        className="h-12 w-full max-w-sm gap-2 text-base md:w-auto md:px-8"
      >
        <RotateCw className="size-5" aria-hidden="true" />
        Reintentar
      </Button>
    </div>
  );
}
