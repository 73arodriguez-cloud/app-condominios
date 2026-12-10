"use client";

import { useMemo, useState, type ComponentProps, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Check, ChevronDown, LoaderCircle, RotateCw, Search, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import { claseCampo } from "@/components/movimientos/clases";
import { Button } from "@/components/ui/button";
import {
  SelectorComprobantes,
  type EstadoSubida,
} from "@/components/movimientos/selector-comprobantes";
import { liberarVistaPrevia, subirComprobante, type ArchivoListo } from "@/lib/movimientos/archivos";
import { rutaMovimientos } from "@/lib/movimientos/reglas";
import {
  esquemaMovimiento,
  type DatosMovimiento,
} from "@/lib/validaciones/movimientos";
import { actualizarMovimiento, crearMovimiento } from "@/app/(app)/[condominio]/movimientos/actions";

export type OpcionCatalogo = { id: string; nombre: string; usos: number };

type Props = {
  condominioId: string;
  modo: "crear" | "editar";
  movimientoId?: string;
  valores: DatosMovimiento;
  cuentas: OpcionCatalogo[];
  conceptos: OpcionCatalogo[];
  rutaCancelar: string;
};

const claseEtiqueta = "text-base font-medium";

type Fase = "editando" | "guardando" | "subiendo" | "fallas";

function MensajeError({ id, mensaje }: { id: string; mensaje?: string }) {
  if (!mensaje) return null;
  return (
    <p id={id} className="text-sm text-destructive">
      {mensaje}
    </p>
  );
}

export function FormularioMovimiento({
  condominioId,
  modo,
  movimientoId,
  valores,
  cuentas,
  conceptos,
  rutaCancelar,
}: Props) {
  const router = useRouter();
  const {
    register,
    handleSubmit,
    setValue,
    setError,
    control,
    reset,
    formState: { errors },
  } = useForm<DatosMovimiento>({
    resolver: zodResolver(esquemaMovimiento),
    defaultValues: valores,
  });

  const tipo = useWatch({ control, name: "tipo" });
  const clasificacionId = useWatch({ control, name: "clasificacionId" });
  const [archivos, setArchivos] = useState<ArchivoListo[]>([]);
  const [estados, setEstados] = useState<Record<string, EstadoSubida>>({});
  const [fase, setFase] = useState<Fase>("editando");
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [guardado, setGuardado] = useState<{ id: string; periodoId: string } | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [busqueda, setBusqueda] = useState("");

  const ocupado = fase === "guardando" || fase === "subiendo";
  const bloqueado = ocupado || fase === "fallas";
  const lista = tipo === "egreso" ? cuentas : conceptos;
  const palabra = tipo === "egreso" ? "cuenta" : "concepto";

  const masUsadas = useMemo(() => {
    const usadas = lista.filter((o) => o.usos > 0).sort((a, b) => b.usos - a.usos);
    const ids = new Set(usadas.map((o) => o.id));
    return [...usadas, ...lista.filter((o) => !ids.has(o.id))].slice(0, 5);
  }, [lista]);

  const seleccionada = lista.find((o) => o.id === clasificacionId) ?? null;
  const visibles =
    seleccionada && !masUsadas.some((o) => o.id === seleccionada.id)
      ? [...masUsadas, seleccionada]
      : masUsadas;

  const resultados = useMemo(() => {
    const q = busqueda
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .trim();
    if (!q) return lista;
    return lista.filter((o) =>
      o.nombre.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().includes(q),
    );
  }, [busqueda, lista]);

  function elegirTipo(nuevo: DatosMovimiento["tipo"]) {
    if (nuevo === tipo) return;
    setValue("tipo", nuevo);
    setValue("clasificacionId", "");
    setBuscando(false);
  }

  function elegirClasificacion(id: string) {
    setValue("clasificacionId", id, { shouldValidate: true });
    setBuscando(false);
    setBusqueda("");
  }

  function irAlTerminar(periodoId: string, id: string, mensaje: string) {
    archivos.forEach(liberarVistaPrevia);
    setArchivos([]);
    setEstados({});
    setGuardado(null);
    setFase("editando");
    reset(valores);
    toast.success(mensaje);
    router.push(
      modo === "crear"
        ? rutaMovimientos(condominioId, { periodo: periodoId })
        : `/${condominioId}/movimientos/${id}`,
    );
  }

  async function subirPendientes(movId: string, lista: ArchivoListo[]) {
    setFase("subiendo");
    let fallas = 0;
    for (const a of lista) {
      setEstados((e) => ({ ...e, [a.clave]: { estado: "subiendo" } }));
      try {
        await subirComprobante(condominioId, movId, a);
        setEstados((e) => ({ ...e, [a.clave]: { estado: "subido" } }));
      } catch (err) {
        fallas += 1;
        const mensaje = err instanceof Error ? err.message : "No se pudo subir.";
        setEstados((e) => ({ ...e, [a.clave]: { estado: "error", error: mensaje } }));
      }
    }
    return fallas;
  }

  async function alGuardar(datos: DatosMovimiento) {
    setErrorGeneral(null);

    if (modo === "editar" && movimientoId) {
      setFase("guardando");
      const r = await actualizarMovimiento(condominioId, movimientoId, datos).catch(() => null);
      if (!r || !r.ok) {
        setFase("editando");
        setErrorGeneral(r?.error ?? "No pudimos conectar. Revisa tu señal e inténtalo de nuevo.");
        if (r && !r.ok && r.campos) {
          for (const [campo, mensaje] of Object.entries(r.campos)) {
            if (mensaje) setError(campo as keyof DatosMovimiento, { message: mensaje });
          }
        }
        return;
      }
      irAlTerminar(r.datos.periodoId, movimientoId, "Cambios guardados");
      return;
    }

    // Crear: 1) movimiento (Server Action) → 2) archivos (navegador) → 3) fila del comprobante.
    setFase("guardando");
    const r = await crearMovimiento(condominioId, {
      ...datos,
      justificacion: archivos.length > 0 ? "" : datos.justificacion,
    }).catch(() => null);
    if (!r || !r.ok) {
      setFase("editando");
      setErrorGeneral(r?.error ?? "No pudimos conectar. Revisa tu señal e inténtalo de nuevo.");
      if (r && !r.ok && r.campos) {
        for (const [campo, mensaje] of Object.entries(r.campos)) {
          if (mensaje) setError(campo as keyof DatosMovimiento, { message: mensaje });
        }
      }
      return;
    }

    const { id, periodoId } = r.datos;
    setGuardado({ id, periodoId });
    const nombre = datos.tipo === "egreso" ? "Egreso guardado" : "Ingreso guardado";
    if (archivos.length === 0) {
      irAlTerminar(periodoId, id, nombre);
      return;
    }
    const fallas = await subirPendientes(id, archivos);
    if (fallas === 0) {
      irAlTerminar(periodoId, id, `${nombre} con su comprobante`);
    } else {
      setFase("fallas");
    }
  }

  async function reintentar() {
    if (!guardado) return;
    const pendientes = archivos.filter((a) => estados[a.clave]?.estado !== "subido");
    const fallas = await subirPendientes(guardado.id, pendientes);
    if (fallas === 0) irAlTerminar(guardado.periodoId, guardado.id, "Comprobantes subidos");
    else setFase("fallas");
  }

  const errorMonto = errors.monto?.message;

  return (
    <form onSubmit={handleSubmit(alGuardar)} noValidate className="flex flex-col gap-6">
      {errorGeneral ? (
        <p
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-base text-destructive"
        >
          {errorGeneral}
        </p>
      ) : null}

      {/* 1. Tipo */}
      <fieldset className="flex flex-col gap-2" disabled={bloqueado}>
        <legend className="sr-only">Tipo de movimiento</legend>
        <div className="grid grid-cols-2 gap-2 rounded-xl bg-muted p-1">
          {(["egreso", "ingreso"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => elegirTipo(t)}
              aria-pressed={tipo === t}
              className={cn(
                "min-h-11 rounded-lg text-base font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                tipo === t ? "bg-background shadow-sm ring-1 ring-foreground/10" : "text-muted-foreground",
              )}
            >
              {t === "egreso" ? "Egreso (gasto)" : "Ingreso"}
            </button>
          ))}
        </div>
      </fieldset>

      {/* 2. Monto */}
      <div className="flex flex-col gap-2">
        <label htmlFor="monto" className={claseEtiqueta}>
          Monto
        </label>
        <div className="relative">
          <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-2xl text-muted-foreground">
            $
          </span>
          <input
            id="monto"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            enterKeyHint="next"
            placeholder="0.00"
            autoFocus={modo === "crear"}
            disabled={bloqueado}
            aria-invalid={errorMonto ? true : undefined}
            aria-describedby={errorMonto ? "monto-error" : undefined}
            className={cn(claseCampo, "h-16 pl-9 text-3xl font-semibold tabular-nums")}
            {...register("monto")}
          />
        </div>
        <MensajeError id="monto-error" mensaje={errorMonto} />
      </div>

      {/* 3. Cuenta / concepto */}
      <fieldset className="flex flex-col gap-2" disabled={bloqueado}>
        <legend className={cn(claseEtiqueta, "mb-2")}>
          {tipo === "egreso" ? "Cuenta" : "Concepto"}
        </legend>
        <div className="grid grid-cols-2 gap-2">
          {visibles.map((o) => (
            <BotonOpcion
              key={o.id}
              activo={clasificacionId === o.id}
              onClick={() => elegirClasificacion(o.id)}
            >
              {o.nombre}
            </BotonOpcion>
          ))}
          <BotonOpcion activo={clasificacionId === ""} onClick={() => elegirClasificacion("")} tenue>
            Sin clasificar
          </BotonOpcion>
        </div>

        {lista.length > masUsadas.length ? (
          buscando ? (
            <div className="flex flex-col gap-2 rounded-xl p-2 ring-1 ring-foreground/10">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.currentTarget.value)}
                  placeholder={`Buscar ${palabra}…`}
                  aria-label={`Buscar ${palabra}`}
                  autoFocus
                  className={cn(claseCampo, "pl-10")}
                />
              </div>
              <ul className="flex max-h-64 flex-col overflow-y-auto">
                {resultados.length === 0 ? (
                  <li className="px-3 py-3 text-base text-muted-foreground">No hay coincidencias.</li>
                ) : (
                  resultados.map((o) => (
                    <li key={o.id}>
                      <button
                        type="button"
                        onClick={() => elegirClasificacion(o.id)}
                        className="flex min-h-11 w-full items-center gap-2 rounded-lg px-3 text-left text-base outline-none hover:bg-muted focus-visible:bg-muted"
                      >
                        <span className="flex-1">{o.nombre}</span>
                        {clasificacionId === o.id ? <Check className="size-5" aria-hidden="true" /> : null}
                      </button>
                    </li>
                  ))
                )}
              </ul>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setBuscando(true)}
              className="flex min-h-11 items-center justify-center gap-2 rounded-lg text-base font-medium text-primary outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <Search className="size-5" aria-hidden="true" />
              Buscar otra {palabra}
            </button>
          )
        ) : null}
        {lista.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Todavía no hay {tipo === "egreso" ? "cuentas" : "conceptos"} en el catálogo. Puedes guardarlo
            sin clasificar.
          </p>
        ) : null}
        <MensajeError id="clasificacion-error" mensaje={errors.clasificacionId?.message} />
      </fieldset>

      {/* 4. Comprobante (solo al crear; en el detalle se agregan más) */}
      {modo === "crear" ? (
        <section className="flex flex-col gap-2" aria-labelledby="titulo-comprobante">
          <h2 id="titulo-comprobante" className={claseEtiqueta}>
            Comprobante{" "}
            <span className="font-normal text-muted-foreground">
              {tipo === "egreso" ? "(factura o recibo)" : "(opcional)"}
            </span>
          </h2>
          <SelectorComprobantes
            archivos={archivos}
            onCambio={setArchivos}
            estados={estados}
            deshabilitado={bloqueado}
          />
          {tipo === "egreso" && archivos.length === 0 ? (
            <div className="flex flex-col gap-2 pt-1">
              <label htmlFor="justificacion" className="text-sm text-muted-foreground">
                ¿No tienes comprobante? Escribe por qué (opcional)
              </label>
              <textarea
                id="justificacion"
                rows={2}
                disabled={bloqueado}
                placeholder="Ej. Pago en efectivo sin recibo"
                className={cn(claseCampo, "h-auto py-2")}
                {...register("justificacion")}
              />
              <MensajeError id="justificacion-error" mensaje={errors.justificacion?.message} />
            </div>
          ) : null}
        </section>
      ) : null}

      {/* 5. Fecha */}
      <div className="flex flex-col gap-2">
        <label htmlFor="fecha" className={claseEtiqueta}>
          Fecha
        </label>
        <input
          id="fecha"
          type="date"
          disabled={bloqueado}
          aria-invalid={errors.fecha ? true : undefined}
          aria-describedby={errors.fecha ? "fecha-error" : undefined}
          className={claseCampo}
          {...register("fecha")}
        />
        <MensajeError id="fecha-error" mensaje={errors.fecha?.message} />
      </div>

      {/* 6. Opcionales plegados */}
      <details
        className="group rounded-xl ring-1 ring-foreground/10"
        open={
          modo === "editar" ||
          Boolean(errors.descripcion || errors.unidad || errors.proveedor || errors.referencia || errors.notas)
        }
      >
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-4 text-base font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
          Más datos (opcional)
          <ChevronDown className="size-5 transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <fieldset className="flex flex-col gap-4 px-4 pb-4" disabled={bloqueado}>
          <CampoTexto
            id="descripcion"
            etiqueta="Descripción"
            ayuda="Si la dejas vacía se usa el nombre de la cuenta."
            error={errors.descripcion?.message}
            {...register("descripcion")}
          />
          <div className="grid grid-cols-2 gap-3">
            <CampoTexto
              id="unidad"
              etiqueta="Unidad o casa"
              placeholder="Ej. C168"
              autoCapitalize="characters"
              error={errors.unidad?.message}
              {...register("unidad")}
            />
            <CampoTexto
              id="referencia"
              etiqueta="Referencia"
              error={errors.referencia?.message}
              {...register("referencia")}
            />
          </div>
          <CampoTexto
            id="proveedor"
            etiqueta="Proveedor"
            error={errors.proveedor?.message}
            {...register("proveedor")}
          />
          <div className="flex flex-col gap-2">
            <label htmlFor="notas" className="text-base">
              Notas
            </label>
            <textarea id="notas" rows={3} className={cn(claseCampo, "h-auto py-2")} {...register("notas")} />
            <MensajeError id="notas-error" mensaje={errors.notas?.message} />
          </div>
          {modo === "editar" && tipo === "egreso" ? (
            <div className="flex flex-col gap-2">
              <label htmlFor="justificacion" className="text-base">
                Justificación si no hay comprobante
              </label>
              <textarea
                id="justificacion"
                rows={2}
                className={cn(claseCampo, "h-auto py-2")}
                {...register("justificacion")}
              />
              <MensajeError id="justificacion-error" mensaje={errors.justificacion?.message} />
            </div>
          ) : null}
        </fieldset>
      </details>

      {fase === "fallas" ? (
        <div role="alert" className="flex flex-col gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950">
          <p className="flex items-start gap-2 text-base">
            <TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            El movimiento ya quedó guardado, pero algún archivo no se pudo subir. Puedes reintentar o
            agregarlo después desde el detalle.
          </p>
        </div>
      ) : null}

      {/* Barra de acción fija, al alcance del pulgar (arriba de la barra inferior) */}
      <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 -mx-4 flex gap-3 border-t bg-background/95 px-4 py-3 backdrop-blur md:bottom-0 md:mx-0 md:border-0 md:px-0">
        {fase === "fallas" && guardado ? (
          <>
            <Link
              href={`/${condominioId}/movimientos/${guardado.id}`}
              className="flex h-12 flex-1 items-center justify-center rounded-lg border text-base font-medium outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              Seguir sin ellos
            </Link>
            <Button type="button" onClick={() => void reintentar()} className="h-12 flex-1 gap-2 text-base">
              <RotateCw className="size-5" aria-hidden="true" />
              Reintentar
            </Button>
          </>
        ) : (
          <>
            {modo === "editar" ? (
              <Link
                href={rutaCancelar}
                className="flex h-12 flex-1 items-center justify-center rounded-lg border text-base font-medium outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                Cancelar
              </Link>
            ) : null}
            <Button type="submit" disabled={ocupado} className="h-12 flex-[2] gap-2 text-base md:flex-none md:px-10">
              {ocupado ? (
                <>
                  <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
                  {fase === "subiendo" ? "Subiendo comprobante…" : "Guardando…"}
                </>
              ) : (
                "Guardar"
              )}
            </Button>
          </>
        )}
      </div>
    </form>
  );
}

function BotonOpcion({
  activo,
  onClick,
  children,
  tenue,
}: {
  activo: boolean;
  onClick: () => void;
  children: ReactNode;
  tenue?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={activo}
      className={cn(
        "flex min-h-12 items-center gap-2 rounded-xl px-3 py-2 text-left text-base leading-tight outline-none ring-1 focus-visible:ring-3 focus-visible:ring-ring/50",
        activo
          ? "bg-primary text-primary-foreground ring-primary"
          : tenue
            ? "text-muted-foreground ring-foreground/15 hover:bg-muted"
            : "ring-foreground/15 hover:bg-muted",
      )}
    >
      {activo ? <Check className="size-5 shrink-0" aria-hidden="true" /> : null}
      <span className="line-clamp-2">{children}</span>
    </button>
  );
}

type CampoTextoProps = ComponentProps<"input"> & {
  id: string;
  etiqueta: string;
  ayuda?: string;
  error?: string;
};

function CampoTexto({ id, etiqueta, ayuda, error, className, ...props }: CampoTextoProps) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-base">
        {etiqueta}
      </label>
      <input
        id={id}
        type="text"
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : ayuda ? `${id}-ayuda` : undefined}
        className={cn(claseCampo, className)}
        {...props}
      />
      {ayuda && !error ? (
        <p id={`${id}-ayuda`} className="text-sm text-muted-foreground">
          {ayuda}
        </p>
      ) : null}
      <MensajeError id={`${id}-error`} mensaje={error} />
    </div>
  );
}
