"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, LoaderCircle } from "lucide-react";

type Opcion = { id: string; etiqueta: string };

/** Selector nativo de mes (cómodo con el pulgar). Cambia ?periodo= en la URL. */
export function SelectorMes({
  opciones,
  seleccionado,
  rutaBase,
}: {
  opciones: Opcion[];
  seleccionado: string;
  /** Ruta sin parámetros, ej. /{condominio}/movimientos */
  rutaBase: string;
}) {
  const router = useRouter();
  const [cargando, iniciar] = useTransition();

  return (
    <label className="relative flex items-center">
      <span className="sr-only">Mes</span>
      <CalendarDays
        className="pointer-events-none absolute left-3 size-5 text-muted-foreground"
        aria-hidden="true"
      />
      <select
        value={seleccionado}
        onChange={(e) => {
          const id = e.currentTarget.value;
          iniciar(() => router.push(`${rutaBase}?periodo=${encodeURIComponent(id)}`));
        }}
        className="h-12 w-full appearance-none rounded-xl border border-input bg-background pr-10 pl-10 text-base font-medium capitalize outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        {opciones.map((o) => (
          <option key={o.id} value={o.id}>
            {o.etiqueta}
          </option>
        ))}
      </select>
      {cargando ? (
        <LoaderCircle className="absolute right-3 size-5 animate-spin text-muted-foreground" aria-hidden="true" />
      ) : (
        <span className="pointer-events-none absolute right-3 text-muted-foreground" aria-hidden="true">
          ▾
        </span>
      )}
    </label>
  );
}
