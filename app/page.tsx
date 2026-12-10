import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Building, ChevronRight } from "lucide-react";
import { BotonSalir } from "@/components/app/boton-salir";
import { LogoCondominio } from "@/components/app/logo-condominio";
import { SinConfiguracion } from "@/components/app/sin-configuracion";
import { Skeleton } from "@/components/ui/skeleton";
import { NOMBRE_ROL, rutaInicioDeRol } from "@/lib/auth/roles";
import { obtenerMisCondominios, obtenerUsuario } from "@/lib/auth/sesion";
import { supabaseConfigurado } from "@/lib/supabase/config";

// "/" decide a dónde va cada persona:
// - sin sesión → /iniciar-sesion
// - un condominio → directo a él
// - varios → selector en tarjetas
// - ninguno → mensaje para pedir invitación
export default function InicioRaiz() {
  if (!supabaseConfigurado()) return <SinConfiguracion />;

  return (
    <Suspense fallback={<EsqueletoSelector />}>
      <Destino />
    </Suspense>
  );
}

async function Destino() {
  const usuario = await obtenerUsuario();
  if (!usuario) redirect("/iniciar-sesion");

  const condominios = await obtenerMisCondominios();

  if (condominios.length === 1) {
    const [unico] = condominios;
    redirect(rutaInicioDeRol(unico.id, unico.rol));
  }

  if (condominios.length === 0) {
    return (
      <Pantalla>
        <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
          <div className="flex size-20 items-center justify-center rounded-full bg-muted">
            <Building className="size-10 text-muted-foreground" aria-hidden="true" />
          </div>
          <div className="flex max-w-sm flex-col gap-2">
            <h1 className="text-2xl font-semibold">Aún no tienes acceso a ningún condominio</h1>
            <p className="text-base text-muted-foreground">
              Pide al administrador que te invite. Cuando lo haga, vuelve a abrir la app.
            </p>
          </div>
          <div className="w-full max-w-sm">
            <BotonSalir className="h-12 justify-center ring-1 ring-foreground/15 hover:bg-muted" />
          </div>
        </div>
      </Pantalla>
    );
  }

  return (
    <Pantalla>
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-5">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold">Elige un condominio</h1>
          <p className="text-base text-muted-foreground">
            Tienes acceso a {condominios.length} condominios.
          </p>
        </div>

        <ul className="grid gap-3 md:grid-cols-2">
          {condominios.map((c) => (
            <li key={c.id}>
              <Link
                href={rutaInicioDeRol(c.id, c.rol)}
                className="flex min-h-20 items-center gap-4 rounded-2xl bg-card p-4 ring-1 ring-foreground/10 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <LogoCondominio
                  nombre={c.nombre}
                  color={c.color}
                  logoUrl={null}
                  className="size-12 text-base"
                />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-lg font-medium">{c.nombre}</span>
                  <span className="text-sm text-muted-foreground">{NOMBRE_ROL[c.rol]}</span>
                </span>
                <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>

        <div className="mt-4 md:max-w-xs">
          <BotonSalir className="h-12 justify-center text-muted-foreground ring-1 ring-foreground/15 hover:bg-muted" />
        </div>
      </div>
    </Pantalla>
  );
}

function Pantalla({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex flex-1 flex-col bg-background px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] md:px-8 md:pt-10">
      {children}
    </main>
  );
}

function EsqueletoSelector() {
  return (
    <Pantalla>
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-4" aria-busy="true">
        <span className="sr-only">Cargando…</span>
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-20 w-full rounded-2xl" />
        <Skeleton className="h-20 w-full rounded-2xl" />
      </div>
    </Pantalla>
  );
}
