"use client";

import { useMemo, useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Check, FileText, LoaderCircle, RotateCw, Trash2, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import { claseCampo } from "@/components/movimientos/clases";
import { Button } from "@/components/ui/button";
import { claseBotonIcono, SelectorFotos, type EstadoSubida } from "@/components/actividades/selector-fotos";
import { liberarFoto, subirFoto, type FotoLista } from "@/lib/actividades/fotos";
import { rutaActividades } from "@/lib/actividades/reglas";
import {
  esquemaActividad,
  esquemaFinanzas,
  MAX_FOTOS,
  MAX_PIE,
  type DatosActividad,
  type DatosFinanzas,
} from "@/lib/validaciones/actividades";
import {
  actualizarActividad,
  actualizarPies,
  crearActividad,
  eliminarEvidencia,
  moverEvidencia,
} from "@/app/(app)/[condominio]/actividades/actions";

const SIN_SENAL = "No pudimos conectar. Revisa tu señal e inténtalo de nuevo.";
const claseEtiqueta = "text-base font-medium";

export type OpcionSeccion = { id: string; nombre: string };

/** Foto ya guardada (solo al editar), con su URL firmada. */
export type FotoGuardada = { id: string; url: string | null; pie: string; esImagen: boolean; nombre: string };

/** Movimiento que se puede ligar; `mes` = "AAAA-MM" para filtrar por la fecha elegida. */
export type OpcionMovimiento = { id: string; mes: string; etiqueta: string };

type Props = {
  condominioId: string;
  modo: "crear" | "editar";
  actividadId?: string;
  valores: DatosActividad;
  secciones: OpcionSeccion[];
  fotosGuardadas?: FotoGuardada[];
  /** null = este rol no ve dinero: el bloque ni se dibuja. */
  dinero: { valores: DatosFinanzas; movimientos: OpcionMovimiento[] } | null;
  rutaCancelar: string;
};

type Fase = "editando" | "guardando" | "subiendo" | "fallas";

function MensajeError({ id, mensaje }: { id: string; mensaje?: string }) {
  if (!mensaje) return null;
  return (
    <p id={id} className="text-sm text-destructive">
      {mensaje}
    </p>
  );
}

export function FormularioActividad({
  condominioId,
  modo,
  actividadId,
  valores,
  secciones,
  fotosGuardadas = [],
  dinero,
  rutaCancelar,
}: Props) {
  const router = useRouter();
  const {
    register,
    handleSubmit,
    setValue,
    setError,
    control,
    formState: { errors },
  } = useForm<DatosActividad>({
    resolver: zodResolver(esquemaActividad),
    defaultValues: valores,
  });

  const seccionId = useWatch({ control, name: "seccionId" });
  const fecha = useWatch({ control, name: "fecha" });
  const lista = useWatch({ control, name: "lista" });

  const [fotos, setFotos] = useState<FotoLista[]>([]);
  const [estados, setEstados] = useState<Record<string, EstadoSubida>>({});
  const [fase, setFase] = useState<Fase>("editando");
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [guardado, setGuardado] = useState<{ id: string; periodoId: string } | null>(null);
  const [pies, setPies] = useState<Record<string, string>>({});
  const [finanzas, setFinanzas] = useState<DatosFinanzas>(dinero?.valores ?? { monto: "", movimientoId: "" });
  const [erroresDinero, setErroresDinero] = useState<Partial<Record<string, string>>>({});
  const [moviendo, iniciarMovimiento] = useTransition();
  // Al guardar, la página se refresca sola y las fotos recién subidas llegarían
  // también como "guardadas": se congela la lista mientras se sube.
  const [congeladas, setCongeladas] = useState<FotoGuardada[]>(fotosGuardadas);

  const ocupado = fase === "guardando" || fase === "subiendo";
  const bloqueado = ocupado || fase === "fallas";
  const guardadas = fase === "editando" ? fotosGuardadas : congeladas;
  const disponibles = MAX_FOTOS - guardadas.length - fotos.length;

  const movimientosDelMes = useMemo(() => {
    if (!dinero) return [];
    const mes = (fecha ?? "").slice(0, 7);
    return dinero.movimientos.filter((m) => m.mes === mes || m.id === finanzas.movimientoId);
  }, [dinero, fecha, finanzas.movimientoId]);

  function terminar(id: string, periodoId: string, mensaje: string) {
    fotos.forEach(liberarFoto);
    setFotos([]);
    setEstados({});
    setFase("editando");
    toast.success(mensaje);
    router.push(modo === "crear" ? rutaActividades(condominioId, periodoId) : `/${condominioId}/actividades/${id}`);
  }

  async function subirPendientes(id: string, pendientes: FotoLista[], ordenInicial: number) {
    setFase("subiendo");
    let fallas = 0;
    for (const [i, f] of pendientes.entries()) {
      setEstados((e) => ({ ...e, [f.clave]: { estado: "subiendo" } }));
      try {
        await subirFoto(condominioId, id, f, ordenInicial + i);
        setEstados((e) => ({ ...e, [f.clave]: { estado: "subido" } }));
      } catch (err) {
        fallas += 1;
        const mensaje = err instanceof Error ? err.message : "No se pudo subir la foto.";
        setEstados((e) => ({ ...e, [f.clave]: { estado: "error", error: mensaje } }));
      }
    }
    return fallas;
  }

  function mostrarErrores(r: { error: string; campos?: Partial<Record<string, string>> }) {
    setErrorGeneral(r.error);
    for (const [campo, mensaje] of Object.entries(r.campos ?? {})) {
      if (!mensaje) continue;
      if (campo === "monto" || campo === "movimientoId") setErroresDinero((e) => ({ ...e, [campo]: mensaje }));
      else setError(campo as keyof DatosActividad, { message: mensaje });
    }
  }

  async function alGuardar(datos: DatosActividad) {
    setErrorGeneral(null);
    setErroresDinero({});

    let datosDinero: DatosFinanzas | undefined;
    if (dinero) {
      const v = esquemaFinanzas.safeParse(finanzas);
      if (!v.success) {
        const campos: Partial<Record<string, string>> = {};
        for (const issue of v.error.issues) {
          const c = String(issue.path[0] ?? "");
          if (c && !campos[c]) campos[c] = issue.message;
        }
        setErroresDinero(campos);
        setErrorGeneral("Revisa el dinero relacionado.");
        return;
      }
      datosDinero = v.data;
    }

    setCongeladas(fotosGuardadas);
    setFase("guardando");

    if (modo === "editar" && actividadId) {
      const r = await actualizarActividad(condominioId, actividadId, datos, datosDinero).catch(() => null);
      if (!r || !r.ok) {
        setFase("editando");
        mostrarErrores(r && !r.ok ? r : { error: SIN_SENAL });
        return;
      }
      if (r.datos.aviso) toast.warning(r.datos.aviso);

      const cambiados = fotosGuardadas
        .filter((g) => pies[g.id] !== undefined && pies[g.id]!.trim() !== g.pie.trim())
        .map((g) => ({ id: g.id, pie: pies[g.id]!.trim() }));
      if (cambiados.length > 0) {
        const rp = await actualizarPies(condominioId, actividadId, cambiados).catch(() => null);
        if (!rp || !rp.ok) toast.warning(rp?.error ?? "No pudimos guardar los pies de foto.");
      }

      setGuardado({ id: actividadId, periodoId: r.datos.periodoId });
      if (fotos.length === 0) {
        terminar(actividadId, r.datos.periodoId, "Cambios guardados");
        return;
      }
      const fallas = await subirPendientes(actividadId, fotos, fotosGuardadas.length);
      if (fallas === 0) terminar(actividadId, r.datos.periodoId, "Cambios guardados con sus fotos");
      else setFase("fallas");
      return;
    }

    // Crear: 1) actividad (Server Action) → 2) fotos (navegador) → 3) fila de cada evidencia.
    const r = await crearActividad(condominioId, datos, datosDinero).catch(() => null);
    if (!r || !r.ok) {
      setFase("editando");
      mostrarErrores(r && !r.ok ? r : { error: SIN_SENAL });
      return;
    }
    if (r.datos.aviso) toast.warning(r.datos.aviso);
    const { id, periodoId } = r.datos;
    setGuardado({ id, periodoId });
    if (fotos.length === 0) {
      terminar(id, periodoId, "Actividad guardada");
      return;
    }
    const fallas = await subirPendientes(id, fotos, 0);
    if (fallas === 0) terminar(id, periodoId, "Actividad guardada con sus fotos");
    else setFase("fallas");
  }

  async function reintentar() {
    if (!guardado) return;
    const pendientes = fotos.filter((f) => estados[f.clave]?.estado !== "subido");
    const yaSubidas = fotos.length - pendientes.length;
    const fallas = await subirPendientes(guardado.id, pendientes, congeladas.length + yaSubidas);
    if (fallas === 0) terminar(guardado.id, guardado.periodoId, "Fotos subidas");
    else setFase("fallas");
  }

  function moverGuardada(id: string, direccion: "arriba" | "abajo") {
    iniciarMovimiento(async () => {
      const r = await moverEvidencia(condominioId, id, direccion).catch(() => null);
      if (!r || !r.ok) {
        toast.error(r?.error ?? SIN_SENAL);
        return;
      }
      router.refresh();
    });
  }

  function quitarGuardada(id: string) {
    if (!window.confirm("¿Quitar esta foto? Se borrará y no se puede deshacer.")) return;
    iniciarMovimiento(async () => {
      const r = await eliminarEvidencia(condominioId, id).catch(() => null);
      if (!r || !r.ok) {
        toast.error(r?.error ?? SIN_SENAL);
        return;
      }
      toast.success("Foto quitada");
      router.refresh();
    });
  }

  const seccionesVisibles = secciones;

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

      {/* 1. Sección */}
      <fieldset className="flex flex-col gap-2" disabled={bloqueado}>
        <legend className={cn(claseEtiqueta, "mb-2")}>Sección</legend>
        {seccionesVisibles.length === 0 ? (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-base text-amber-950 ring-1 ring-amber-300">
            Todavía no hay secciones en el catálogo. Pide al administrador que las agregue en Configuración.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {seccionesVisibles.map((s) => (
              <BotonOpcion
                key={s.id}
                activo={seccionId === s.id}
                onClick={() => setValue("seccionId", s.id, { shouldValidate: true })}
              >
                {s.nombre}
              </BotonOpcion>
            ))}
          </div>
        )}
        <MensajeError id="seccion-error" mensaje={errors.seccionId?.message} />
      </fieldset>

      {/* 2. Título */}
      <div className="flex flex-col gap-2">
        <label htmlFor="titulo" className={claseEtiqueta}>
          Título
        </label>
        <input
          id="titulo"
          type="text"
          autoComplete="off"
          enterKeyHint="next"
          placeholder="Ej. Poda de árboles en área común"
          disabled={bloqueado}
          aria-invalid={errors.titulo ? true : undefined}
          aria-describedby={errors.titulo ? "titulo-error" : undefined}
          className={claseCampo}
          {...register("titulo")}
        />
        <MensajeError id="titulo-error" mensaje={errors.titulo?.message} />
      </div>

      {/* 3. Fotos */}
      <section className="flex flex-col gap-2" aria-labelledby="titulo-fotos">
        <h2 id="titulo-fotos" className={claseEtiqueta}>
          Fotos <span className="font-normal text-muted-foreground">(antes y después)</span>
        </h2>

        {guardadas.length > 0 ? (
          <ol className="flex flex-col gap-2" aria-label="Fotos guardadas">
            {guardadas.map((g, i) => (
              <li key={g.id} className="flex flex-col gap-2 rounded-xl p-2 ring-1 ring-foreground/10">
                <div className="flex items-center gap-3">
                  {g.url && g.esImagen ? (
                    // eslint-disable-next-line @next/next/no-img-element -- URL firmada temporal de Storage
                    <img src={g.url} alt={`Foto ${i + 1}`} className="size-20 shrink-0 rounded-lg object-cover" />
                  ) : (
                    <span className="flex size-20 shrink-0 items-center justify-center rounded-lg bg-muted">
                      <FileText className="size-7 text-muted-foreground" aria-hidden="true" />
                    </span>
                  )}
                  <p className="min-w-0 flex-1 text-sm font-medium">Foto {i + 1}</p>
                  <button
                    type="button"
                    onClick={() => quitarGuardada(g.id)}
                    disabled={bloqueado || moviendo}
                    className={cn(claseBotonIcono, "hover:text-destructive")}
                    aria-label={`Quitar foto ${i + 1}`}
                  >
                    <Trash2 className="size-5" aria-hidden="true" />
                  </button>
                </div>
                <div className="flex items-center gap-1">
                  <label className="min-w-0 flex-1">
                    <span className="sr-only">Pie de la foto {i + 1}</span>
                    <input
                      type="text"
                      value={pies[g.id] ?? g.pie}
                      maxLength={MAX_PIE}
                      disabled={bloqueado}
                      placeholder="Pie de foto (opcional)"
                      onChange={(e) => {
                        const valor = e.currentTarget.value;
                        setPies((p) => ({ ...p, [g.id]: valor }));
                      }}
                      className={claseCampo}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => moverGuardada(g.id, "arriba")}
                    disabled={bloqueado || moviendo || i === 0}
                    className={claseBotonIcono}
                    aria-label={`Subir foto ${i + 1}`}
                  >
                    <ArrowUp className="size-5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moverGuardada(g.id, "abajo")}
                    disabled={bloqueado || moviendo || i === guardadas.length - 1}
                    className={claseBotonIcono}
                    aria-label={`Bajar foto ${i + 1}`}
                  >
                    <ArrowDown className="size-5" aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ol>
        ) : null}

        <SelectorFotos
          fotos={fotos}
          onCambio={setFotos}
          estados={estados}
          deshabilitado={bloqueado}
          disponibles={disponibles}
        />
        {guardadas.length > 0 && fotos.length > 0 ? (
          <p className="text-sm text-muted-foreground">Las fotos nuevas se agregan al final.</p>
        ) : null}
      </section>

      {/* 4. Fecha */}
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

      {/* 5. Descripción */}
      <div className="flex flex-col gap-2">
        <label htmlFor="descripcion" className={claseEtiqueta}>
          Descripción <span className="font-normal text-muted-foreground">(opcional)</span>
        </label>
        <textarea
          id="descripcion"
          rows={4}
          disabled={bloqueado}
          placeholder="¿Qué se hizo? ¿Quién lo hizo? ¿Qué falta?"
          aria-invalid={errors.descripcion ? true : undefined}
          aria-describedby={errors.descripcion ? "descripcion-error" : undefined}
          className={cn(claseCampo, "h-auto py-2")}
          {...register("descripcion")}
        />
        <MensajeError id="descripcion-error" mensaje={errors.descripcion?.message} />
      </div>

      {/* 6. Dinero relacionado: solo administrador y capturista (decidido en el servidor) */}
      {dinero ? (
        <fieldset
          className="flex flex-col gap-4 rounded-xl p-4 ring-1 ring-foreground/10"
          disabled={bloqueado}
        >
          <legend className={cn(claseEtiqueta, "px-1")}>
            Dinero relacionado <span className="font-normal text-muted-foreground">(opcional)</span>
          </legend>
          <p className="-mt-2 text-sm text-muted-foreground">
            Solo lo ven el administrador y el capturista. No cambia los saldos.
          </p>
          <div className="flex flex-col gap-2">
            <label htmlFor="monto" className="text-base">
              Monto informativo
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-lg text-muted-foreground">
                $
              </span>
              <input
                id="monto"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder="0.00"
                value={finanzas.monto}
                onChange={(e) => {
                  const monto = e.currentTarget.value;
                  setFinanzas((f) => ({ ...f, monto }));
                }}
                aria-invalid={erroresDinero.monto ? true : undefined}
                aria-describedby={erroresDinero.monto ? "monto-error" : undefined}
                className={cn(claseCampo, "pl-8 tabular-nums")}
              />
            </div>
            <MensajeError id="monto-error" mensaje={erroresDinero.monto} />
          </div>
          <div className="flex flex-col gap-2">
            <label htmlFor="movimiento" className="text-base">
              Ligar a un movimiento del mismo mes
            </label>
            <select
              id="movimiento"
              value={finanzas.movimientoId}
              onChange={(e) => {
                const movimientoId = e.currentTarget.value;
                setFinanzas((f) => ({ ...f, movimientoId }));
              }}
              aria-invalid={erroresDinero.movimientoId ? true : undefined}
              aria-describedby={erroresDinero.movimientoId ? "movimiento-error" : undefined}
              className={cn(claseCampo, "pr-8")}
            >
              <option value="">Sin ligar</option>
              {movimientosDelMes.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.etiqueta}
                </option>
              ))}
            </select>
            {movimientosDelMes.length === 0 ? (
              <p className="text-sm text-muted-foreground">No hay movimientos en el mes de esta fecha.</p>
            ) : null}
            <MensajeError id="movimiento-error" mensaje={erroresDinero.movimientoId} />
          </div>
        </fieldset>
      ) : null}

      {/* 7. Lista para el reporte */}
      <button
        type="button"
        role="switch"
        aria-checked={lista}
        disabled={bloqueado}
        onClick={() => setValue("lista", !lista)}
        className="flex min-h-14 items-center gap-4 rounded-xl px-4 py-3 text-left ring-1 ring-foreground/10 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60"
      >
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-base font-medium">Lista para el reporte</span>
          <span className="text-sm text-muted-foreground">
            {lista ? "Saldrá en el reporte del mes." : "Se guarda como borrador; no sale en el reporte."}
          </span>
        </span>
        <span
          aria-hidden="true"
          className={cn(
            "relative h-8 w-14 shrink-0 rounded-full transition-colors",
            lista ? "bg-primary" : "bg-muted-foreground/30",
          )}
        >
          <span
            className={cn(
              "absolute top-1 left-1 size-6 rounded-full bg-background shadow transition-transform",
              lista && "translate-x-6",
            )}
          />
        </span>
      </button>

      {fase === "fallas" ? (
        <div role="alert" className="flex flex-col gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950">
          <p className="flex items-start gap-2 text-base">
            <TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            La actividad ya quedó guardada, pero alguna foto no se pudo subir. Toca “Reintentar” o agrégala
            después desde “Editar”.
          </p>
        </div>
      ) : null}

      {/* Barra de acción fija, al alcance del pulgar (arriba de la barra inferior) */}
      <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 -mx-4 flex gap-3 border-t bg-background/95 px-4 py-3 backdrop-blur md:bottom-0 md:mx-0 md:border-0 md:px-0">
        {fase === "fallas" && guardado ? (
          <>
            <Link
              href={`/${condominioId}/actividades/${guardado.id}`}
              className="flex h-12 flex-1 items-center justify-center rounded-lg border text-base font-medium outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              Seguir sin ellas
            </Link>
            <Button type="button" onClick={() => void reintentar()} className="h-12 flex-1 gap-2 text-base">
              <RotateCw className="size-5" aria-hidden="true" />
              Reintentar
            </Button>
          </>
        ) : (
          <>
            <Link
              href={rutaCancelar}
              aria-disabled={ocupado}
              className={cn(
                "flex h-12 flex-1 items-center justify-center rounded-lg border text-base font-medium outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50",
                ocupado && "pointer-events-none opacity-50",
              )}
            >
              Cancelar
            </Link>
            <Button type="submit" disabled={ocupado} className="h-12 flex-[2] gap-2 text-base md:flex-none md:px-10">
              {ocupado ? (
                <>
                  <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
                  {fase === "subiendo" ? "Subiendo fotos…" : "Guardando…"}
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

function BotonOpcion({ activo, onClick, children }: { activo: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={activo}
      className={cn(
        "flex min-h-12 items-center gap-2 rounded-xl px-3 py-2 text-left text-base leading-tight outline-none ring-1 focus-visible:ring-3 focus-visible:ring-ring/50",
        activo ? "bg-primary text-primary-foreground ring-primary" : "ring-foreground/15 hover:bg-muted",
      )}
    >
      {activo ? <Check className="size-5 shrink-0" aria-hidden="true" /> : null}
      <span className="line-clamp-2">{children}</span>
    </button>
  );
}
