import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { SinConfiguracion } from "@/components/app/sin-configuracion";
import { FormularioNuevoCondominio } from "@/components/configuracion/formulario-nuevo-condominio";
import { Skeleton } from "@/components/ui/skeleton";
import { obtenerMisCondominios, obtenerUsuario } from "@/lib/auth/sesion";
import { supabaseConfigurado } from "@/lib/supabase/config";

export const metadata: Metadata = { title: "Crear condominio · Condominios" };

export default function NuevoCondominioPage() {
  if (!supabaseConfigurado()) return <SinConfiguracion />;
  return (
    <Suspense fallback={<Esqueleto />}>
      <NuevoCondominio />
    </Suspense>
  );
}

async function NuevoCondominio() {
  const usuario = await obtenerUsuario();
  if (!usuario) redirect("/iniciar-sesion");

  // La base vuelve a exigirlo en crear_condominio; aquí solo damos un mensaje claro.
  const condominios = await obtenerMisCondominios();
  const esAdministrador = condominios.some((c) => c.rol === "administrador");

  return (
    <Pantalla>
      <Link
        href="/"
        className="-ml-2 flex min-h-11 w-fit items-center gap-2 rounded-lg px-2 text-base text-muted-foreground outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <ArrowLeft className="size-5" aria-hidden="true" />
        Volver
      </Link>
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">Crear otro condominio</h1>
        <p className="text-base text-muted-foreground">Tendrá su propio espacio, separado de los demás.</p>
      </div>
      {esAdministrador ? (
        <FormularioNuevoCondominio />
      ) : (
        <p className="rounded-2xl bg-muted/50 px-6 py-10 text-center text-base text-muted-foreground">
          Solo un administrador puede crear condominios nuevos.
        </p>
      )}
    </Pantalla>
  );
}

function Pantalla({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex flex-1 flex-col bg-background px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] md:px-8 md:pt-10">
      <div className="mx-auto flex w-full max-w-xl flex-col gap-5">{children}</div>
    </main>
  );
}

function Esqueleto() {
  return (
    <Pantalla>
      <span className="sr-only">Cargando…</span>
      <Skeleton className="h-8 w-56" />
      <Skeleton className="h-12 w-full" />
      <Skeleton className="h-24 w-full" />
    </Pantalla>
  );
}
