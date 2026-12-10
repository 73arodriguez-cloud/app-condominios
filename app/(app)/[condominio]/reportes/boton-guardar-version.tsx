"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { TipoReporte } from "@/lib/pdf/tipos";
import { cn } from "@/lib/utils";
import { guardarVersionReporteAccion } from "./actions";

// Botón "Guardar versión" (solo administrador). Es la única forma de guardar
// una versión del PDF: ver o compartir no guarda nada.

export function BotonGuardarVersion({
  condominioId,
  periodoId,
  tipo,
  className,
}: {
  condominioId: string;
  periodoId: string;
  tipo: TipoReporte;
  className?: string;
}) {
  const [guardando, iniciar] = useTransition();
  const router = useRouter();

  function alTocar() {
    iniciar(async () => {
      try {
        const resultado = await guardarVersionReporteAccion(condominioId, periodoId, tipo);
        if (resultado.ok) {
          toast.success(resultado.mensaje);
          router.refresh();
        } else {
          toast.error(resultado.error);
        }
      } catch {
        toast.error("No pudimos guardar la versión. Revisa tu señal e inténtalo de nuevo.");
      }
    });
  }

  return (
    <Button
      type="button"
      variant="secondary"
      onClick={alTocar}
      disabled={guardando}
      aria-busy={guardando}
      className={cn("h-12 gap-2 px-4 text-base", className)}
    >
      {guardando ? (
        <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
      ) : (
        <Save className="size-5" aria-hidden="true" />
      )}
      {guardando ? "Guardando…" : "Guardar versión"}
    </Button>
  );
}
