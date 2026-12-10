import { Skeleton } from "@/components/ui/skeleton";

// Lo que se ve mientras llegan los datos (señal débil). Sin `children`:
// los fallbacks de <Suspense> deben ser estáticos.

/** Marco completo de la app (encabezado + barra inferior) mientras carga. */
export function EsqueletoApp() {
  return (
    <div className="flex flex-1 flex-col md:flex-row" aria-busy="true">
      <span className="sr-only">Cargando…</span>
      <aside className="hidden border-r md:flex md:w-64 md:flex-col md:gap-3 md:p-4">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-11 w-full" />
      </aside>
      <div className="flex flex-1 flex-col">
        <div className="bg-muted pt-[env(safe-area-inset-top)] md:hidden">
          <div className="flex h-14 items-center gap-3 px-4">
            <Skeleton className="size-10 bg-background/60" />
            <Skeleton className="h-5 w-40 bg-background/60" />
          </div>
        </div>
        <EsqueletoPagina />
      </div>
      <div className="fixed inset-x-0 bottom-0 border-t bg-background pb-[env(safe-area-inset-bottom)] md:hidden">
        <div className="h-16" />
      </div>
    </div>
  );
}

/** Contenido de una página mientras carga. */
export function EsqueletoPagina() {
  return (
    <div className="flex flex-col gap-4 px-4 py-5 md:px-8 md:py-8" aria-busy="true">
      <span className="sr-only">Cargando…</span>
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-5 w-32" />
      <div className="grid gap-4 md:grid-cols-2">
        <Skeleton className="h-28 w-full rounded-xl" />
        <Skeleton className="h-28 w-full rounded-xl" />
      </div>
    </div>
  );
}
