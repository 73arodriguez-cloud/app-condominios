import type { Metadata } from "next";
import Link from "next/link";
import { LogOut } from "lucide-react";
import { BotonSalir } from "@/components/app/boton-salir";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Salir · Condominios",
};

// Confirmación de cierre de sesión. El botón llama a la Server Action `cerrarSesion`.
export default function SalirPage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 bg-background px-6 pt-[max(2rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))] text-center">
      <div className="flex size-20 items-center justify-center rounded-full bg-muted">
        <LogOut className="size-10 text-muted-foreground" aria-hidden="true" />
      </div>
      <div className="flex max-w-sm flex-col gap-2">
        <h1 className="text-2xl font-semibold">¿Quieres salir?</h1>
        <p className="text-base text-muted-foreground">
          Para volver a entrar necesitarás tu correo y tu contraseña.
        </p>
      </div>
      <div className="flex w-full max-w-sm flex-col gap-3">
        <BotonSalir className="h-12 justify-center bg-primary font-medium text-primary-foreground hover:bg-primary/80" />
        <Link
          href="/"
          className={cn(buttonVariants({ variant: "outline" }), "h-12 w-full text-base")}
        >
          Cancelar
        </Link>
      </div>
    </main>
  );
}
