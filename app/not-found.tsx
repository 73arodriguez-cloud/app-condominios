import Link from "next/link";
import { Building } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Se muestra si la dirección no existe o si la persona no tiene acceso a ese
// condominio (no revelamos cuál de los dos casos es).
export default function NoEncontrado() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 bg-background px-6 pt-[max(2rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))] text-center">
      <div className="flex size-20 items-center justify-center rounded-full bg-muted">
        <Building className="size-10 text-muted-foreground" aria-hidden="true" />
      </div>
      <div className="flex max-w-sm flex-col gap-2">
        <h1 className="text-2xl font-semibold">No encontramos esta pantalla</h1>
        <p className="text-base text-muted-foreground">
          Puede que la dirección esté mal escrita o que no tengas acceso a este condominio.
        </p>
      </div>
      <Link
        href="/"
        className={cn(buttonVariants(), "h-12 w-full max-w-sm text-base md:w-auto md:px-8")}
      >
        Ir al inicio
      </Link>
    </main>
  );
}
