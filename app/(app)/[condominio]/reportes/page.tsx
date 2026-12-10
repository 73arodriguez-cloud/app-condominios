import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { ClipboardList, ExternalLink, FileText, History, Info, type LucideIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EsqueletoPagina } from "@/components/app/esqueletos";
import { exigirRol } from "@/lib/auth/sesion";
import { formatoFechaLarga, nombrePeriodo, ZONA_HORARIA } from "@/lib/calculos";
import { guardaVersiones, nombreArchivoReporte, puedeVerReporte } from "@/lib/pdf/permisos";
import type { EstadoPeriodo, TipoReporte } from "@/lib/pdf/tipos";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { BotonCompartir } from "./boton-compartir";
import { BotonGuardarVersion } from "./boton-guardar-version";

export const metadata: Metadata = { title: "Reportes · Condominios" };

type Props = {
  params: Promise<{ condominio: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const NOMBRE_ESTADO: Record<EstadoPeriodo, string> = {
  abierto: "Abierto",
  en_revision: "En revisión",
  cerrado: "Cerrado",
};

const NOMBRE_TIPO: Record<TipoReporte, string> = {
  finanzas: "Finanzas",
  actividades: "Actividades",
};

const HORA_MX = new Intl.DateTimeFormat("es-MX", {
  timeZone: ZONA_HORARIA,
  hour: "numeric",
  minute: "2-digit",
});

function capitalizar(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

function fechaHora(iso: string): string {
  return `${formatoFechaLarga(iso)}, ${HORA_MX.format(new Date(iso))}`;
}

export default function ReportesPage(props: Props) {
  return (
    <Suspense fallback={<EsqueletoPagina />}>
      <Reportes {...props} />
    </Suspense>
  );
}

type PeriodoLista = { id: string; anio: number; mes: number; estado: EstadoPeriodo };

async function Reportes({ params, searchParams }: Props) {
  const { condominio } = await params;
  const { rol } = await exigirRol(condominio, ["administrador", "comite"]);
  const busqueda = await searchParams;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("periodos_estado")
    .select("id, anio, mes, estado")
    .eq("condominio_id", condominio)
    .order("anio", { ascending: false })
    .order("mes", { ascending: false });
  if (error) throw new Error("No pudimos cargar los meses.");

  const periodos: PeriodoLista[] = (data ?? []).flatMap((p) =>
    p.id && p.anio !== null && p.mes !== null && p.estado
      ? [{ id: p.id, anio: p.anio, mes: p.mes, estado: p.estado }]
      : [],
  );
  // El comité solo ve meses cerrados.
  const visibles = rol === "comite" ? periodos.filter((p) => p.estado === "cerrado") : periodos;

  if (visibles.length === 0) {
    return (
      <Contenedor>
        <div className="rounded-2xl border border-dashed px-6 py-10 text-center">
          <p className="text-lg font-medium">Todavía no hay reportes</p>
          <p className="mt-2 text-base text-muted-foreground">
            {rol === "comite"
              ? "Los reportes aparecen aquí cuando el administrador cierra el mes."
              : "Primero abre un mes en Periodos y registra sus movimientos."}
          </p>
        </div>
      </Contenedor>
    );
  }

  const pedido = typeof busqueda.periodo === "string" ? busqueda.periodo : undefined;
  const periodo = visibles.find((p) => p.id === pedido) ?? visibles[0];
  const nombreMes = nombrePeriodo(periodo);

  const versiones = await cargarVersiones(supabase, condominio, periodo.id);
  const tipos: { tipo: TipoReporte; descripcion: string; Icono: LucideIcon }[] = [
    {
      tipo: "finanzas",
      descripcion: "Resumen, ingresos por concepto, detalle de egresos y tendencia de 12 meses.",
      Icono: FileText,
    },
    {
      tipo: "actividades",
      descripcion: "Actividades listas para reporte, con sus fotos, en formato de presentación.",
      Icono: ClipboardList,
    },
  ];

  return (
    <Contenedor>
      {/* Elegir mes: formulario normal (funciona aunque la página no termine de cargar) */}
      <form method="get" className="flex flex-col gap-2 md:flex-row md:items-end md:gap-3">
        <div className="flex flex-1 flex-col gap-2 md:max-w-sm">
          <label htmlFor="periodo" className="text-base font-medium">
            Mes del reporte
          </label>
          <select
            key={periodo.id}
            id="periodo"
            name="periodo"
            defaultValue={periodo.id}
            className="h-12 w-full rounded-lg border border-input bg-background px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {visibles.map((p) => (
              <option key={p.id} value={p.id}>
                {capitalizar(nombrePeriodo(p))} · {NOMBRE_ESTADO[p.estado]}
              </option>
            ))}
          </select>
        </div>
        <button
          type="submit"
          className={cn(buttonVariants({ variant: "secondary" }), "h-12 px-5 text-base")}
        >
          Ver este mes
        </button>
      </form>

      <p className="text-base text-muted-foreground">
        {capitalizar(nombreMes)} ·{" "}
        <span className="font-medium text-foreground">{NOMBRE_ESTADO[periodo.estado]}</span>
      </p>

      {guardaVersiones(rol) ? (
        <p className="flex items-start gap-2 rounded-lg bg-muted px-3 py-3 text-sm text-muted-foreground">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          Ver o compartir un PDF no guarda nada. Cuando el reporte esté listo, toca
          &quot;Guardar versión&quot; y quedará abajo, en &quot;Versiones guardadas&quot;. Ninguna
          versión se borra.
        </p>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2">
        {tipos.map(({ tipo, descripcion, Icono }) => {
          const permitido = puedeVerReporte(rol, tipo, periodo.estado);
          const url = `/api/reportes/${condominio}/${periodo.id}/${tipo}`;
          const nombreArchivo = nombreArchivoReporte(tipo, nombreMes);
          return (
            <Card key={tipo}>
              <CardHeader>
                <div className="flex items-center gap-3">
                  <span className="flex size-10 items-center justify-center rounded-full bg-(--condominio)/15">
                    <Icono className="size-5" aria-hidden="true" />
                  </span>
                  <CardTitle className="text-lg">{NOMBRE_TIPO[tipo]}</CardTitle>
                </div>
                <CardDescription className="text-base">{descripcion}</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                {permitido ? (
                  <>
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener"
                      className={cn(buttonVariants(), "h-12 flex-1 gap-2 px-4 text-base")}
                    >
                      <ExternalLink className="size-5" aria-hidden="true" />
                      Ver PDF de {NOMBRE_TIPO[tipo]}
                    </a>
                    <BotonCompartir
                      url={url}
                      nombreArchivo={nombreArchivo}
                      titulo={`Reporte de ${NOMBRE_TIPO[tipo].toLowerCase()} · ${nombreMes}`}
                      className="flex-1"
                    />
                    {guardaVersiones(rol) ? (
                      <BotonGuardarVersion
                        condominioId={condominio}
                        periodoId={periodo.id}
                        tipo={tipo}
                        className="w-full sm:basis-full"
                      />
                    ) : null}
                  </>
                ) : (
                  <p className="text-base text-muted-foreground">
                    Disponible cuando el mes esté cerrado.
                  </p>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      <section className="flex flex-col gap-3" aria-labelledby="versiones-titulo">
        <h2 id="versiones-titulo" className="flex items-center gap-2 text-lg font-semibold">
          <History className="size-5" aria-hidden="true" />
          Versiones guardadas
        </h2>
        {versiones.length === 0 ? (
          <p className="text-base text-muted-foreground">
            {guardaVersiones(rol)
              ? "Todavía no hay versiones de este mes. Toca \"Guardar versión\" en el reporte que quieras conservar."
              : "El administrador todavía no ha guardado versiones de este mes."}
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {versiones.map((v) => (
              <li
                key={v.id}
                className="flex flex-col gap-3 rounded-xl border px-4 py-3 md:flex-row md:items-center md:justify-between"
              >
                <div className="flex flex-col">
                  <span className="text-base font-medium">
                    {NOMBRE_TIPO[v.tipo]} · versión {v.version}
                  </span>
                  <span className="text-sm text-muted-foreground">{fechaHora(v.generado_en)}</span>
                </div>
                {v.url ? (
                  <div className="flex gap-3">
                    <a
                      href={v.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={cn(
                        buttonVariants({ variant: "outline" }),
                        "h-12 flex-1 gap-2 px-4 text-base md:flex-none",
                      )}
                    >
                      <ExternalLink className="size-5" aria-hidden="true" />
                      Abrir
                    </a>
                    <BotonCompartir
                      url={v.url}
                      nombreArchivo={nombreArchivoReporte(v.tipo, nombreMes).replace(
                        /\.pdf$/,
                        `-v${v.version}.pdf`,
                      )}
                      titulo={`Reporte de ${NOMBRE_TIPO[v.tipo].toLowerCase()} · ${nombreMes}`}
                      className="flex-1 md:flex-none"
                    />
                  </div>
                ) : (
                  <span className="text-sm text-muted-foreground">No disponible por ahora.</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </Contenedor>
  );
}

function Contenedor({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col gap-5 px-4 py-5 md:px-8 md:py-8">
      <h1 className="text-2xl font-semibold">Reportes</h1>
      {children}
    </div>
  );
}

type Version = {
  id: string;
  tipo: TipoReporte;
  version: number;
  generado_en: string;
  url: string | null;
};

/** Versiones guardadas del mes (RLS: administrador siempre; comité, meses cerrados). */
async function cargarVersiones(
  supabase: Awaited<ReturnType<typeof createClient>>,
  condominioId: string,
  periodoId: string,
): Promise<Version[]> {
  const { data, error } = await supabase
    .from("reportes")
    .select("id, tipo, version, storage_path, generado_en")
    .eq("condominio_id", condominioId)
    .eq("periodo_id", periodoId)
    .order("generado_en", { ascending: false })
    .limit(30);
  if (error || !data || data.length === 0) return [];

  // URLs firmadas de 1 hora (el bucket `reportes` es privado).
  const { data: firmadas } = await supabase.storage.from("reportes").createSignedUrls(
    data.map((r) => r.storage_path),
    60 * 60,
  );
  const urlPorRuta = new Map<string, string>(
    (firmadas ?? []).flatMap((f): [string, string][] =>
      f.path && !f.error && f.signedUrl ? [[f.path, f.signedUrl]] : [],
    ),
  );

  return data.map((r) => ({
    id: r.id,
    tipo: r.tipo,
    version: r.version,
    generado_en: r.generado_en,
    url: urlPorRuta.get(r.storage_path) ?? null,
  }));
}
