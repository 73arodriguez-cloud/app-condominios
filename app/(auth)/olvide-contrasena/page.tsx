import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, KeyRound } from "lucide-react";
import { SinConfiguracion } from "@/components/app/sin-configuracion";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { FormularioOlvideContrasena } from "./formulario-olvide-contrasena";

export const metadata: Metadata = { title: "Olvidé mi contraseña · Condominios" };

export default function OlvideContrasenaPage() {
  if (!supabaseConfigurado()) return <SinConfiguracion />;

  return (
    <main className="flex flex-1 flex-col bg-muted/40 px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] md:items-center md:justify-center">
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col md:flex-none">
        <Link
          href="/iniciar-sesion"
          className="-ml-2 mb-4 flex min-h-11 w-fit items-center gap-2 rounded-lg px-2 text-base text-muted-foreground outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <ArrowLeft className="size-5" aria-hidden="true" />
          Volver
        </Link>
        <div className="flex flex-col items-center gap-3 pb-8 text-center">
          <div className="flex size-16 items-center justify-center rounded-2xl bg-[#1d4ed8]">
            <KeyRound className="size-8 text-white" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-semibold">¿Olvidaste tu contraseña?</h1>
          <p className="text-base text-muted-foreground">
            Escribe tu correo y te enviaremos un enlace para crear una nueva.
          </p>
        </div>
        <div className="rounded-2xl bg-background p-5 shadow-sm ring-1 ring-foreground/10">
          <FormularioOlvideContrasena />
        </div>
      </div>
    </main>
  );
}
