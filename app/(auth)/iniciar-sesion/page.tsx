import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Building } from "lucide-react";
import { AvisoEnlace } from "./aviso-enlace";
import { SinConfiguracion } from "@/components/app/sin-configuracion";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { FormularioInicioSesion } from "./formulario-inicio-sesion";

export const metadata: Metadata = {
  title: "Iniciar sesión · Condominios",
};

// Pantalla estática (no lee cookies): el proxy ya manda al inicio a quien
// tenga sesión abierta.
export default function IniciarSesionPage() {
  if (!supabaseConfigurado()) {
    return <SinConfiguracion />;
  }

  return (
    <main className="flex flex-1 flex-col bg-muted/40 px-5 pt-[max(2.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] md:items-center md:justify-center">
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col md:flex-none">
        <div className="flex flex-col items-center gap-3 pb-8 text-center">
          <div className="flex size-16 items-center justify-center rounded-2xl bg-[#1d4ed8]">
            <Building className="size-8 text-white" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-semibold">Condominios</h1>
          <p className="text-base text-muted-foreground">
            Entra con el correo y la contraseña que te dio el administrador.
          </p>
        </div>

        <Suspense fallback={null}>
          <AvisoEnlace />
        </Suspense>

        <div className="rounded-2xl bg-background p-5 shadow-sm ring-1 ring-foreground/10">
          <FormularioInicioSesion />
        </div>

        <Link
          href="/olvide-contrasena"
          className="mx-auto mt-4 flex min-h-11 items-center rounded-lg px-3 text-base font-medium text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          ¿Olvidaste tu contraseña?
        </Link>
      </div>
    </main>
  );
}
