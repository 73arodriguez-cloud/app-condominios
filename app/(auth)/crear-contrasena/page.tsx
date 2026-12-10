import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { KeyRound } from "lucide-react";
import { SinConfiguracion } from "@/components/app/sin-configuracion";
import { Skeleton } from "@/components/ui/skeleton";
import { obtenerUsuario } from "@/lib/auth/sesion";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { FormularioCrearContrasena } from "./formulario-crear-contrasena";

export const metadata: Metadata = { title: "Crear contraseña · Condominios" };

// Aquí llega quien abrió el correo de invitación o de "olvidé mi contraseña"
// (app/auth/confirm ya le abrió la sesión). Exige sesión.
export default function CrearContrasenaPage() {
  if (!supabaseConfigurado()) return <SinConfiguracion />;
  return (
    <main className="flex flex-1 flex-col bg-muted/40 px-5 pt-[max(2.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] md:items-center md:justify-center">
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col md:flex-none">
        <div className="flex flex-col items-center gap-3 pb-8 text-center">
          <div className="flex size-16 items-center justify-center rounded-2xl bg-[#1d4ed8]">
            <KeyRound className="size-8 text-white" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-semibold">Crea tu contraseña</h1>
          <Suspense fallback={<Skeleton className="h-6 w-56" />}>
            <Saludo />
          </Suspense>
        </div>
        <div className="rounded-2xl bg-background p-5 shadow-sm ring-1 ring-foreground/10">
          <FormularioCrearContrasena />
        </div>
      </div>
    </main>
  );
}

async function Saludo() {
  const usuario = await obtenerUsuario();
  if (!usuario) redirect("/iniciar-sesion");
  return (
    <p className="text-base text-muted-foreground">
      Con ella vas a entrar a la app{usuario.email ? (
        <>
          {" "}
          como <span className="font-medium break-all text-foreground">{usuario.email}</span>
        </>
      ) : null}
      .
    </p>
  );
}
