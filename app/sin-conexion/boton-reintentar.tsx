"use client";

import { RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export function BotonReintentar() {
  return (
    <Button
      type="button"
      size="lg"
      className="h-12 w-full gap-2 text-base md:w-auto md:px-8"
      onClick={() => window.location.reload()}
    >
      <RotateCw className="size-5" aria-hidden="true" />
      Reintentar
    </Button>
  );
}
