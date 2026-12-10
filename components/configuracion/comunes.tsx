"use client";

import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { colorTextoSobre } from "@/lib/color";
import { COLORES_SUGERIDOS } from "@/lib/validaciones/configuracion";

export const SIN_SENAL = "No pudimos conectar. Revisa tu señal e inténtalo de nuevo.";

export function AvisoError({ mensaje }: { mensaje: string | null }) {
  if (!mensaje) return null;
  return (
    <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-base text-destructive">
      {mensaje}
    </p>
  );
}

export function ErrorCampo({ id, mensaje }: { id: string; mensaje?: string | null }) {
  if (!mensaje) return null;
  return (
    <p id={id} className="text-sm text-destructive">
      {mensaje}
    </p>
  );
}

/** Selector de color: 6 sugeridos (botones de 44 px) + selector nativo. */
export function SelectorColor({
  id,
  valor,
  onCambio,
  error,
}: {
  id: string;
  valor: string;
  onCambio: (color: string) => void;
  error?: string | null;
}) {
  const actual = valor.toLowerCase();
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-base font-medium">Color del condominio</legend>
      <div className="flex flex-wrap items-center gap-2">
        {COLORES_SUGERIDOS.map((c) => {
          const elegido = actual === c.valor;
          return (
            <button
              key={c.valor}
              type="button"
              onClick={() => onCambio(c.valor)}
              aria-pressed={elegido}
              aria-label={c.nombre}
              title={c.nombre}
              className={cn(
                "flex size-11 items-center justify-center rounded-full outline-none ring-offset-2 ring-offset-background focus-visible:ring-3 focus-visible:ring-ring/60",
                elegido && "ring-2 ring-foreground",
              )}
              style={{ backgroundColor: c.valor }}
            >
              {elegido ? (
                <Check className="size-5" style={{ color: colorTextoSobre(c.valor) }} aria-hidden="true" />
              ) : null}
            </button>
          );
        })}
        <label
          htmlFor={id}
          className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-3 text-base ring-1 ring-foreground/15 hover:bg-muted"
        >
          <input
            id={id}
            type="color"
            value={/^#[0-9a-f]{6}$/i.test(valor) ? valor : "#1d4ed8"}
            onChange={(e) => onCambio(e.currentTarget.value)}
            className="size-7 cursor-pointer rounded-full border-0 bg-transparent p-0"
          />
          Otro
        </label>
      </div>
      <ErrorCampo id={`${id}-error`} mensaje={error} />
    </fieldset>
  );
}
