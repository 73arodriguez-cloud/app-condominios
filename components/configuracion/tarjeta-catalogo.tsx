"use client";

import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, ChevronDown, LoaderCircle, Pencil, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { claseCampo } from "@/components/movimientos/clases";
import { AvisoError, ErrorCampo, SIN_SENAL } from "@/components/configuracion/comunes";
import {
  agregarElementoCatalogo,
  cambiarActivoCatalogo,
  cambiarFrecuenciaCuenta,
  moverElementoCatalogo,
  renombrarElementoCatalogo,
} from "@/app/(app)/[condominio]/configuracion/actions";
import {
  campoNombreCatalogo,
  FRECUENCIAS,
  NOMBRE_FRECUENCIA,
  type Catalogo,
  type Frecuencia,
} from "@/lib/validaciones/configuracion";

export type ElementoCatalogo = {
  id: string;
  nombre: string;
  activo: boolean;
  frecuencia?: Frecuencia;
};

const claseIcono =
  "flex size-11 shrink-0 items-center justify-center rounded-lg ring-1 ring-foreground/15 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-40";

const claseSelect = cn(claseCampo, "h-11 w-auto pr-8");

/** Tarjeta plegable con un catálogo: agregar, renombrar, ordenar y desactivar. */
export function TarjetaCatalogo({
  condominioId,
  catalogo,
  titulo,
  descripcion,
  singular,
  elementos,
  icono,
}: {
  condominioId: string;
  catalogo: Catalogo;
  titulo: string;
  descripcion: string;
  /** "concepto", "cuenta", "sección" (para los textos). */
  singular: string;
  elementos: ElementoCatalogo[];
  icono: ReactNode;
}) {
  const activos = elementos.filter((e) => e.activo).length;
  const conFrecuencia = catalogo === "cuentas_egreso";

  return (
    <details className="group overflow-hidden rounded-2xl bg-card ring-1 ring-foreground/10">
      <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 px-4 py-3 outline-none hover:bg-muted/50 focus-visible:bg-muted [&::-webkit-details-marker]:hidden">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted">{icono}</span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-lg font-medium">{titulo}</span>
          <span className="text-sm text-muted-foreground">
            {activos} activos{elementos.length > activos ? ` · ${elementos.length - activos} desactivados` : ""}
          </span>
        </span>
        <ChevronDown
          className="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
          aria-hidden="true"
        />
      </summary>

      <div className="flex flex-col gap-4 border-t px-4 py-4">
        <p className="text-sm text-muted-foreground">{descripcion}</p>
        <FormularioAgregar condominioId={condominioId} catalogo={catalogo} singular={singular} conFrecuencia={conFrecuencia} />

        {elementos.length === 0 ? (
          <p className="rounded-xl bg-muted/50 px-4 py-6 text-center text-base text-muted-foreground">
            Todavía no hay ninguno. Agrega el primero arriba.
          </p>
        ) : (
          <ul className="flex flex-col divide-y rounded-xl ring-1 ring-foreground/10">
            {elementos.map((el, i) => (
              <FilaElemento
                key={el.id}
                condominioId={condominioId}
                catalogo={catalogo}
                elemento={el}
                esPrimero={i === 0}
                esUltimo={i === elementos.length - 1}
                conFrecuencia={conFrecuencia}
              />
            ))}
          </ul>
        )}
      </div>
    </details>
  );
}

function FormularioAgregar({
  condominioId,
  catalogo,
  singular,
  conFrecuencia,
}: {
  condominioId: string;
  catalogo: Catalogo;
  singular: string;
  conFrecuencia: boolean;
}) {
  const router = useRouter();
  const [nombre, setNombre] = useState("");
  const [frecuencia, setFrecuencia] = useState<Frecuencia>("mensual");
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  const id = `nuevo-${catalogo}`;

  function enviar(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const r = campoNombreCatalogo.safeParse(nombre);
    if (!r.success) {
      setError(r.error.issues[0]?.message ?? "Escribe el nombre.");
      return;
    }
    iniciar(async () => {
      const res = await agregarElementoCatalogo(condominioId, catalogo, {
        nombre: r.data,
        frecuencia: conFrecuencia ? frecuencia : undefined,
      }).catch(() => null);
      if (!res || !res.ok) {
        setError(res?.error ?? SIN_SENAL);
        return;
      }
      setNombre("");
      toast.success(`Listo, se agregó “${r.data}”.`);
      router.refresh();
    });
  }

  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-2">
      <label htmlFor={id} className="text-base font-medium">
        Agregar {singular}
      </label>
      <div className="flex flex-col gap-2 md:flex-row">
        <input
          id={id}
          type="text"
          autoComplete="off"
          placeholder="Nombre"
          value={nombre}
          onChange={(e) => setNombre(e.currentTarget.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className={claseCampo}
        />
        <div className="flex gap-2">
          {conFrecuencia ? (
            <select
              aria-label="Frecuencia"
              value={frecuencia}
              onChange={(e) => setFrecuencia(e.currentTarget.value as Frecuencia)}
              className={cn(claseCampo, "h-12 flex-1 md:w-40 md:flex-none")}
            >
              {FRECUENCIAS.map((f) => (
                <option key={f} value={f}>
                  {NOMBRE_FRECUENCIA[f]}
                </option>
              ))}
            </select>
          ) : null}
          <Button type="submit" disabled={pendiente} className="h-12 flex-1 gap-2 text-base md:flex-none md:px-5">
            {pendiente ? (
              <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
            ) : (
              <Plus className="size-5" aria-hidden="true" />
            )}
            Agregar
          </Button>
        </div>
      </div>
      <ErrorCampo id={`${id}-error`} mensaje={error} />
    </form>
  );
}

function FilaElemento({
  condominioId,
  catalogo,
  elemento,
  esPrimero,
  esUltimo,
  conFrecuencia,
}: {
  condominioId: string;
  catalogo: Catalogo;
  elemento: ElementoCatalogo;
  esPrimero: boolean;
  esUltimo: boolean;
  conFrecuencia: boolean;
}) {
  const router = useRouter();
  const [editando, setEditando] = useState(false);
  const [nombre, setNombre] = useState(elemento.nombre);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();

  function ejecutar(accion: () => Promise<{ ok: boolean; error?: string } | null>, exito?: string) {
    setError(null);
    iniciar(async () => {
      const res = await accion().catch(() => null);
      if (!res || !res.ok) {
        setError(res?.error ?? SIN_SENAL);
        return;
      }
      if (exito) toast.success(exito);
      setEditando(false);
      router.refresh();
    });
  }

  function guardarNombre(e: FormEvent) {
    e.preventDefault();
    const r = campoNombreCatalogo.safeParse(nombre);
    if (!r.success) {
      setError(r.error.issues[0]?.message ?? "Escribe el nombre.");
      return;
    }
    if (r.data === elemento.nombre) {
      setEditando(false);
      return;
    }
    ejecutar(() => renombrarElementoCatalogo(condominioId, catalogo, elemento.id, r.data), "Nombre cambiado.");
  }

  const idCampo = `renombrar-${elemento.id}`;

  return (
    <li className={cn("flex flex-col gap-3 p-3", !elemento.activo && "bg-muted/40")} aria-busy={pendiente}>
      {editando ? (
        <form onSubmit={guardarNombre} noValidate className="flex flex-col gap-2">
          <label htmlFor={idCampo} className="sr-only">
            Nuevo nombre
          </label>
          <input
            id={idCampo}
            type="text"
            autoFocus
            value={nombre}
            onChange={(e) => setNombre(e.currentTarget.value)}
            className={claseCampo}
          />
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={pendiente}
              onClick={() => {
                setNombre(elemento.nombre);
                setEditando(false);
                setError(null);
              }}
              className="h-11 flex-1 text-base"
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={pendiente} className="h-11 flex-1 gap-2 text-base">
              {pendiente ? <LoaderCircle className="size-5 animate-spin" aria-hidden="true" /> : null}
              Guardar
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex items-start justify-between gap-2">
          <p className={cn("min-w-0 flex-1 text-base break-words", !elemento.activo && "text-muted-foreground line-through")}>
            {elemento.nombre}
          </p>
          {!elemento.activo ? (
            <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-sm text-muted-foreground">Desactivado</span>
          ) : null}
        </div>
      )}

      {!editando ? (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className={claseIcono}
            disabled={pendiente || esPrimero}
            aria-label={`Subir “${elemento.nombre}”`}
            onClick={() => ejecutar(() => moverElementoCatalogo(condominioId, catalogo, elemento.id, "subir"))}
          >
            <ArrowUp className="size-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            className={claseIcono}
            disabled={pendiente || esUltimo}
            aria-label={`Bajar “${elemento.nombre}”`}
            onClick={() => ejecutar(() => moverElementoCatalogo(condominioId, catalogo, elemento.id, "bajar"))}
          >
            <ArrowDown className="size-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            className={claseIcono}
            disabled={pendiente}
            aria-label={`Cambiar el nombre de “${elemento.nombre}”`}
            onClick={() => setEditando(true)}
          >
            <Pencil className="size-5" aria-hidden="true" />
          </button>
          {conFrecuencia && elemento.frecuencia ? (
            <select
              aria-label={`Frecuencia de “${elemento.nombre}”`}
              value={elemento.frecuencia}
              disabled={pendiente}
              onChange={(e) => {
                const f = e.currentTarget.value as Frecuencia;
                ejecutar(() => cambiarFrecuenciaCuenta(condominioId, elemento.id, f), "Frecuencia cambiada.");
              }}
              className={claseSelect}
            >
              {FRECUENCIAS.map((f) => (
                <option key={f} value={f}>
                  {NOMBRE_FRECUENCIA[f]}
                </option>
              ))}
            </select>
          ) : null}
          <button
            type="button"
            disabled={pendiente}
            onClick={() =>
              ejecutar(
                () => cambiarActivoCatalogo(condominioId, catalogo, elemento.id, !elemento.activo),
                elemento.activo ? "Desactivado. Ya no aparecerá en las listas para elegir." : "Activado de nuevo.",
              )
            }
            className={cn(
              "ml-auto flex min-h-11 items-center gap-2 rounded-lg px-3 text-base font-medium ring-1 ring-foreground/15 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60",
              elemento.activo ? "text-destructive" : "text-foreground",
            )}
          >
            {pendiente ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : null}
            {elemento.activo ? "Desactivar" : "Activar"}
          </button>
        </div>
      ) : null}

      <AvisoError mensaje={error} />
    </li>
  );
}
