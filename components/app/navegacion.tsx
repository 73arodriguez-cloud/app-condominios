"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Building } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Rol } from "@/lib/auth/roles";
import { BotonSalir } from "@/components/app/boton-salir";
import {
  EXTRAS_POR_ROL,
  PESTANAS_POR_ROL,
  rutaDe,
  type Destino,
} from "@/components/app/destinos";

function coincide(pathname: string, ruta: string) {
  return pathname === ruta || pathname.startsWith(`${ruta}/`);
}

function estaActivo(pathname: string, condominioId: string, destino: Destino, rol: Rol) {
  const ruta = rutaDe(condominioId, destino.segmento);
  if (destino.segmento === "") return pathname === ruta;
  if (coincide(pathname, ruta)) return true;
  // "Más" se queda marcado mientras estás en una de sus opciones.
  if (destino.segmento === "mas") {
    return EXTRAS_POR_ROL[rol].some((extra) =>
      coincide(pathname, rutaDe(condominioId, extra.segmento)),
    );
  }
  return false;
}

/** Barra inferior fija (solo celular). Respeta el área segura del iPhone. */
export function BarraInferior({ condominioId, rol }: { condominioId: string; rol: Rol }) {
  const pathname = usePathname();
  const pestanas = PESTANAS_POR_ROL[rol];

  return (
    <nav
      aria-label="Navegación principal"
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-background pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul
        className="mx-auto grid max-w-lg"
        style={{ gridTemplateColumns: `repeat(${pestanas.length}, minmax(0, 1fr))` }}
      >
        {pestanas.map((destino) => {
          const activo = estaActivo(pathname, condominioId, destino, rol);
          const { Icono } = destino;
          return (
            <li key={destino.segmento || "inicio"}>
              <Link
                href={rutaDe(condominioId, destino.segmento)}
                aria-current={activo ? "page" : undefined}
                className={cn(
                  "flex min-h-16 flex-col items-center justify-center gap-1 px-1 text-xs outline-none focus-visible:bg-muted",
                  activo ? "font-semibold text-foreground" : "text-muted-foreground",
                )}
              >
                <span
                  className={cn(
                    "flex h-8 w-14 items-center justify-center rounded-full transition-colors",
                    activo && "bg-(--condominio)/15",
                  )}
                >
                  <Icono className="size-6" aria-hidden="true" />
                </span>
                <span className="max-w-full truncate">{destino.etiqueta}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function EnlaceLateral({
  href,
  activo,
  destino,
}: {
  href: string;
  activo: boolean;
  destino: Destino;
}) {
  const { Icono } = destino;
  return (
    <Link
      href={href}
      aria-current={activo ? "page" : undefined}
      className={cn(
        "flex min-h-11 items-center gap-3 rounded-lg px-3 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        activo
          ? "bg-(--condominio)/15 font-semibold text-foreground"
          : "text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      <Icono className="size-5 shrink-0" aria-hidden="true" />
      <span className="truncate">{destino.etiqueta}</span>
    </Link>
  );
}

/** Enlaces de la barra lateral (solo computadora). */
export function NavegacionLateral({
  condominioId,
  rol,
  variosCondominios,
}: {
  condominioId: string;
  rol: Rol;
  variosCondominios: boolean;
}) {
  const pathname = usePathname();
  const principales = PESTANAS_POR_ROL[rol].filter((d) => d.segmento !== "mas");
  const extras = EXTRAS_POR_ROL[rol];

  return (
    <nav aria-label="Navegación principal" className="flex flex-1 flex-col gap-1 p-3">
      {principales.map((destino) => (
        <EnlaceLateral
          key={destino.segmento || "inicio"}
          href={rutaDe(condominioId, destino.segmento)}
          activo={estaActivo(pathname, condominioId, destino, rol)}
          destino={destino}
        />
      ))}

      {extras.length > 0 ? (
        <>
          <p className="mt-4 px-3 pb-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Administración
          </p>
          {extras.map((destino) => (
            <EnlaceLateral
              key={destino.segmento}
              href={rutaDe(condominioId, destino.segmento)}
              activo={estaActivo(pathname, condominioId, destino, rol)}
              destino={destino}
            />
          ))}
        </>
      ) : null}

      <div className="mt-auto flex flex-col gap-1 border-t pt-3">
        {variosCondominios ? (
          <EnlaceLateral
            href="/"
            activo={false}
            destino={{ segmento: "", etiqueta: "Cambiar condominio", Icono: Building }}
          />
        ) : null}
        <BotonSalir className="text-muted-foreground hover:bg-muted hover:text-foreground" />
      </div>
    </nav>
  );
}
