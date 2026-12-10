import { Suspense, type CSSProperties, type ReactNode } from "react";
import { notFound, redirect } from "next/navigation";
import { EsqueletoApp } from "@/components/app/esqueletos";
import { LogoCondominio } from "@/components/app/logo-condominio";
import { BarraInferior, NavegacionLateral } from "@/components/app/navegacion";
import { SinConfiguracion } from "@/components/app/sin-configuracion";
import {
  obtenerCondominio,
  obtenerMembresia,
  obtenerMisCondominios,
  obtenerUsuario,
} from "@/lib/auth/sesion";
import { colorSeguro, colorTextoSobre } from "@/lib/color";
import { createClient } from "@/lib/supabase/server";
import { supabaseConfigurado } from "@/lib/supabase/config";

type Props = {
  children: ReactNode;
  params: Promise<{ condominio: string }>;
};

// Con `cacheComponents`, leer params o cookies fuera de <Suspense> bloquea la
// pantalla. Por eso el layout es síncrono y todo lo que depende del usuario
// (membresía, rol, condominio) se resuelve dentro del <Suspense>.
export default function CondominioLayout({ children, params }: Props) {
  return (
    <Suspense fallback={<EsqueletoApp />}>
      <MarcoCondominio params={params}>{children}</MarcoCondominio>
    </Suspense>
  );
}

async function MarcoCondominio({ children, params }: Props) {
  if (!supabaseConfigurado()) return <SinConfiguracion />;

  const { condominio: condominioId } = await params;

  const usuario = await obtenerUsuario();
  if (!usuario) redirect("/iniciar-sesion");

  // Seguridad en el servidor: si no es miembro activo, la ruta "no existe".
  const membresia = await obtenerMembresia(condominioId);
  if (!membresia) notFound();

  const [condominio, misCondominios] = await Promise.all([
    obtenerCondominio(condominioId),
    obtenerMisCondominios(),
  ]);
  if (!condominio) notFound();

  const logoUrl = await urlFirmadaLogo(condominio.logo_path);
  const color = colorSeguro(condominio.color);
  const colorTexto = colorTextoSobre(color);
  const variosCondominios = misCondominios.length > 1;

  return (
    <div
      className="flex flex-1 flex-col md:flex-row"
      style={{ "--condominio": color } as CSSProperties}
    >
      {/* Barra lateral: solo computadora */}
      <aside className="hidden border-r bg-sidebar md:sticky md:top-0 md:flex md:h-dvh md:w-64 md:shrink-0 md:flex-col">
        <div
          className="flex items-center gap-3 px-4 py-4"
          style={{ backgroundColor: color, color: colorTexto }}
        >
          <LogoCondominio
            nombre={condominio.nombre}
            color={condominio.color}
            logoUrl={logoUrl}
            sobreColor
          />
          <p className="line-clamp-2 text-base leading-tight font-semibold">{condominio.nombre}</p>
        </div>
        <NavegacionLateral
          condominioId={condominioId}
          rol={membresia.rol}
          variosCondominios={variosCondominios}
        />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Encabezado: solo celular */}
        <header
          className="sticky top-0 z-30 pt-[env(safe-area-inset-top)] md:hidden"
          style={{ backgroundColor: color, color: colorTexto }}
        >
          <div className="flex h-14 items-center gap-3 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))]">
            <LogoCondominio
              nombre={condominio.nombre}
              color={condominio.color}
              logoUrl={logoUrl}
              className="size-9"
              sobreColor
            />
            <p className="truncate text-lg font-semibold">{condominio.nombre}</p>
          </div>
        </header>

        {/* Espacio abajo para que la barra inferior no tape el contenido */}
        <main className="flex flex-1 flex-col pb-[calc(4rem+env(safe-area-inset-bottom)+1rem)] md:pb-0">
          {children}
        </main>
      </div>

      <BarraInferior condominioId={condominioId} rol={membresia.rol} />
    </div>
  );
}

/** URL firmada (1 hora) del logo en el bucket privado `logos`. Si falla, sin logo. */
async function urlFirmadaLogo(logoPath: string | null): Promise<string | null> {
  if (!logoPath) return null;
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.storage
      .from("logos")
      .createSignedUrl(logoPath, 60 * 60);
    if (error || !data?.signedUrl) return null;
    return data.signedUrl;
  } catch {
    return null;
  }
}
