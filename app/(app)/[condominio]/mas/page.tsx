import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Building, ChevronRight, Plus } from "lucide-react";
import { BotonSalir } from "@/components/app/boton-salir";
import { EXTRAS_POR_ROL, rutaDe } from "@/components/app/destinos";
import { EsqueletoPagina } from "@/components/app/esqueletos";
import { ROLES, NOMBRE_ROL } from "@/lib/auth/roles";
import {
  exigirRol,
  obtenerMisCondominios,
  obtenerNombreUsuario,
} from "@/lib/auth/sesion";

export const metadata: Metadata = { title: "Más · Condominios" };

type Props = { params: Promise<{ condominio: string }> };

export default function MasPage({ params }: Props) {
  return (
    <Suspense fallback={<EsqueletoPagina />}>
      <Mas params={params} />
    </Suspense>
  );
}

const claseFila =
  "flex min-h-14 w-full items-center gap-3 px-4 text-base outline-none hover:bg-muted focus-visible:bg-muted";

async function Mas({ params }: Props) {
  const { condominio } = await params;
  const { usuario, rol } = await exigirRol(condominio, ROLES);
  const [nombre, misCondominios] = await Promise.all([
    obtenerNombreUsuario(),
    obtenerMisCondominios(),
  ]);
  const extras = EXTRAS_POR_ROL[rol];

  return (
    <div className="flex flex-col gap-5 px-4 py-5 md:px-8 md:py-8">
      <h1 className="text-2xl font-semibold">Más</h1>

      <section className="rounded-2xl bg-muted/50 p-4">
        <p className="text-lg font-medium">{nombre || "Tu cuenta"}</p>
        {usuario.email ? (
          <p className="truncate text-base text-muted-foreground">{usuario.email}</p>
        ) : null}
        <p className="mt-1 text-base text-muted-foreground">
          Rol: <span className="font-medium text-foreground">{NOMBRE_ROL[rol]}</span>
        </p>
      </section>

      {extras.length > 0 ? (
        <section aria-labelledby="titulo-admin" className="flex flex-col gap-2">
          <h2 id="titulo-admin" className="px-1 text-sm font-medium text-muted-foreground">
            Administración
          </h2>
          <ul className="divide-y overflow-hidden rounded-2xl ring-1 ring-foreground/10">
            {extras.map(({ segmento, etiqueta, descripcion, Icono }) => (
              <li key={segmento}>
                <Link href={rutaDe(condominio, segmento)} className={claseFila}>
                  <Icono className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <span className="flex min-w-0 flex-1 flex-col py-2">
                    <span className="font-medium">{etiqueta}</span>
                    {descripcion ? (
                      <span className="truncate text-sm text-muted-foreground">{descripcion}</span>
                    ) : null}
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                </Link>
              </li>
            ))}
            {rol === "administrador" ? (
              <li>
                <Link href="/nuevo-condominio" className={claseFila}>
                  <Plus className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <span className="flex min-w-0 flex-1 flex-col py-2">
                    <span className="font-medium">Crear otro condominio</span>
                    <span className="truncate text-sm text-muted-foreground">
                      Con su propio espacio, separado de este
                    </span>
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                </Link>
              </li>
            ) : null}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="titulo-sesion" className="flex flex-col gap-2">
        <h2 id="titulo-sesion" className="px-1 text-sm font-medium text-muted-foreground">
          Sesión
        </h2>
        <ul className="divide-y overflow-hidden rounded-2xl ring-1 ring-foreground/10">
          {misCondominios.length > 1 ? (
            <li>
              <Link href="/" className={claseFila}>
                <Building className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <span className="flex-1 font-medium">Cambiar condominio</span>
                <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
              </Link>
            </li>
          ) : null}
          <li>
            <BotonSalir className="min-h-14 rounded-none px-4 font-medium text-destructive hover:bg-muted focus-visible:bg-muted focus-visible:ring-0" />
          </li>
        </ul>
      </section>
    </div>
  );
}
