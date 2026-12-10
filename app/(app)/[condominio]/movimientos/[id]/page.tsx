import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, Copy, Download, ExternalLink, FileText, Pencil, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import { EsqueletoPagina } from "@/components/app/esqueletos";
import {
  AgregarComprobantes,
  BotonEliminarMovimiento,
  BotonEsCorrecto,
  BotonQuitarComprobante,
} from "@/components/movimientos/acciones-movimiento";
import { EtiquetaEstado } from "@/components/movimientos/resumen-saldos";
import { exigirRol } from "@/lib/auth/sesion";
import {
  aCentavos,
  detectarPosiblesDuplicados,
  formatoFechaCorta,
  formatoFechaLarga,
  formatoMXN,
  nombrePeriodo,
} from "@/lib/calculos";
import { puedeEditarEnEstado, rutaMovimientos } from "@/lib/movimientos/reglas";
import { createClient } from "@/lib/supabase/server";
import { esquemaId, NOMBRE_TIPO_COMPROBANTE } from "@/lib/validaciones/movimientos";

export const metadata: Metadata = { title: "Movimiento · Condominios" };

type Props = { params: Promise<{ condominio: string; id: string }> };

/** ¿El comprobante es un XML (factura)? Se descarga en lugar de abrirse. */
function esXml(c: { tipo_contenido: string | null; storage_path: string }): boolean {
  const tipo = (c.tipo_contenido ?? "").toLowerCase();
  return tipo === "application/xml" || tipo === "text/xml" || c.storage_path.toLowerCase().endsWith(".xml");
}

export default function DetalleMovimientoPage({ params }: Props) {
  return (
    <Suspense fallback={<EsqueletoPagina />}>
      <DetalleMovimiento params={params} />
    </Suspense>
  );
}

async function DetalleMovimiento({ params }: Props) {
  const { condominio, id } = await params;
  const { rol } = await exigirRol(condominio, ["administrador", "capturista", "comite"]);
  if (!esquemaId.safeParse(id).success) notFound();

  const supabase = await createClient();
  const { data: m, error } = await supabase
    .from("movimientos")
    .select(
      "id, fecha, tipo, descripcion, monto, unidad, proveedor, referencia, notas, origen, revisado_duplicado, justificacion_sin_comprobante, periodo_id, concepto_ingreso_id, cuenta_egreso_id, cuenta:cuentas_egreso!movimientos_cuenta_fk(nombre), concepto:conceptos_ingreso!movimientos_concepto_fk(nombre), periodo:periodos!movimientos_periodo_fk(id, anio, mes, estado), comprobantes(id, storage_path, nombre_archivo, tipo_contenido, tipo, tamano_bytes)",
    )
    .eq("id", id)
    .eq("condominio_id", condominio)
    .maybeSingle();
  if (error) throw new Error("No pudimos cargar el movimiento.");
  // Ya no existe (p. ej. se acaba de eliminar) o RLS no deja verlo (comité con mes no cerrado):
  // se regresa a la lista en lugar de mostrar un error.
  if (!m || !m.periodo) redirect(rutaMovimientos(condominio));

  const monto = aCentavos(m.monto);
  const estado = m.periodo.estado;
  const editable = puedeEditarEnEstado(estado, rol);
  const clasificacion = m.tipo === "egreso" ? m.cuenta?.nombre : m.concepto?.nombre;
  const comprobantes = m.comprobantes ?? [];

  // URLs firmadas de 1 hora (bucket privado). Los XML se firman con
  // `download` para que se descarguen en lugar de abrirse en el navegador.
  const urls = new Map<string, string>();
  const xmls = comprobantes.filter(esXml);
  const otros = comprobantes.filter((c) => !esXml(c));
  if (otros.length > 0) {
    const { data: firmadas } = await supabase.storage
      .from("comprobantes")
      .createSignedUrls(
        otros.map((c) => c.storage_path),
        60 * 60,
      );
    for (const f of firmadas ?? []) {
      if (f.path && f.signedUrl && !f.error) urls.set(f.path, f.signedUrl);
    }
  }
  if (xmls.length > 0) {
    const firmadasXml = await Promise.all(
      xmls.map((c) =>
        supabase.storage.from("comprobantes").createSignedUrl(c.storage_path, 60 * 60, {
          download: c.nombre_archivo?.trim() || true,
        }),
      ),
    );
    firmadasXml.forEach((r, i) => {
      const c = xmls[i];
      if (c && r.data?.signedUrl && !r.error) urls.set(c.storage_path, r.data.signedUrl);
    });
  }

  // ¿Posible duplicado? Misma fecha y monto en el mes, con descripción parecida.
  let otrosDuplicados: { id: string; descripcion: string; fecha: string }[] = [];
  if (!m.revisado_duplicado) {
    const { data: mismos } = await supabase
      .from("movimientos")
      .select("id, fecha, tipo, monto, descripcion, concepto_ingreso_id, cuenta_egreso_id, revisado_duplicado")
      .eq("condominio_id", condominio)
      .eq("periodo_id", m.periodo_id)
      .eq("fecha", m.fecha)
      .eq("monto", m.monto);
    const candidatos = (mismos ?? []).map((x) => ({ ...x, monto: aCentavos(x.monto) }));
    const grupo = detectarPosiblesDuplicados(candidatos).find((g) => g.includes(m.id));
    if (grupo) {
      otrosDuplicados = candidatos
        .filter((x) => grupo.includes(x.id) && x.id !== m.id)
        .map((x) => ({ id: x.id, descripcion: x.descripcion, fecha: x.fecha }));
    }
  }

  const sinComprobante =
    m.tipo === "egreso" && comprobantes.length === 0 && !(m.justificacion_sin_comprobante ?? "").trim();

  const datos: { etiqueta: string; valor: string | null }[] = [
    { etiqueta: "Fecha", valor: formatoFechaLarga(m.fecha) },
    { etiqueta: m.tipo === "egreso" ? "Cuenta" : "Concepto", valor: clasificacion ?? "Sin clasificar" },
    { etiqueta: "Unidad o casa", valor: m.unidad },
    { etiqueta: "Proveedor", valor: m.proveedor },
    { etiqueta: "Referencia", valor: m.referencia },
    { etiqueta: "Notas", valor: m.notas },
    { etiqueta: "Justificación sin comprobante", valor: m.justificacion_sin_comprobante },
    { etiqueta: "Origen", valor: m.origen === "importado" ? "Importado del banco" : "Captura manual" },
  ];

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-4 md:px-8 md:py-8">
      <div className="flex items-center gap-2">
        <Link
          href={rutaMovimientos(condominio, { periodo: m.periodo.id })}
          className="-ml-2 flex size-11 items-center justify-center rounded-full outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
          aria-label="Volver a movimientos"
        >
          <ArrowLeft className="size-6" aria-hidden="true" />
        </Link>
        <p className="flex-1 truncate text-base text-muted-foreground capitalize">
          {nombrePeriodo(m.periodo)}
        </p>
        <EtiquetaEstado estado={estado} />
      </div>

      <section className="flex flex-col gap-1">
        <p className="text-sm font-medium text-muted-foreground">
          {m.tipo === "egreso" ? "Egreso" : "Ingreso"}
        </p>
        <p
          className={cn(
            "text-4xl font-semibold tabular-nums",
            m.tipo === "ingreso" ? "text-emerald-800" : "text-red-800",
          )}
        >
          {m.tipo === "ingreso" ? "+" : "−"}
          {formatoMXN(monto)}
        </p>
        <h1 className="text-xl font-medium text-balance">{m.descripcion}</h1>
      </section>

      {otrosDuplicados.length > 0 ? (
        <section
          aria-labelledby="titulo-duplicado"
          className="flex flex-col gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950"
        >
          <h2 id="titulo-duplicado" className="flex items-center gap-2 text-base font-semibold">
            <Copy className="size-5" aria-hidden="true" />
            Posible duplicado
          </h2>
          <p className="text-base">
            Hay otro movimiento con la misma fecha, el mismo monto y una descripción parecida:
          </p>
          <ul className="flex flex-col gap-1">
            {otrosDuplicados.map((d) => (
              <li key={d.id}>
                <Link
                  href={`/${condominio}/movimientos/${d.id}`}
                  className="flex min-h-11 items-center gap-2 rounded-lg bg-background/70 px-3 text-base underline-offset-4 hover:underline"
                >
                  <span className="tabular-nums">{formatoFechaCorta(d.fecha)}</span>
                  <span className="truncate">{d.descripcion}</span>
                </Link>
              </li>
            ))}
          </ul>
          {editable ? (
            <div className="flex gap-3">
              <BotonEsCorrecto condominioId={condominio} movimientoId={m.id} />
              <BotonEliminarMovimiento
                condominioId={condominio}
                movimientoId={m.id}
                descripcion={m.descripcion}
              />
            </div>
          ) : null}
        </section>
      ) : null}

      <dl className="divide-y rounded-xl ring-1 ring-foreground/10">
        {datos
          .filter((d) => d.valor && d.valor.trim() !== "")
          .map((d) => (
            <div key={d.etiqueta} className="flex flex-col gap-0.5 px-4 py-3 md:flex-row md:gap-4">
              <dt className="text-sm text-muted-foreground md:w-48 md:shrink-0">{d.etiqueta}</dt>
              <dd
                className={cn(
                  "text-base break-words whitespace-pre-line",
                  d.valor === "Sin clasificar" && "text-amber-800",
                )}
              >
                {d.valor}
              </dd>
            </div>
          ))}
      </dl>

      <section aria-labelledby="titulo-comprobantes" className="flex flex-col gap-3">
        <h2 id="titulo-comprobantes" className="text-lg font-semibold">
          Comprobantes
        </h2>
        {sinComprobante ? (
          <p className="flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-base text-amber-950 ring-1 ring-amber-300">
            <TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            Este egreso no tiene comprobante ni justificación.
          </p>
        ) : null}
        {comprobantes.length === 0 && !sinComprobante ? (
          <p className="text-base text-muted-foreground">Sin comprobantes.</p>
        ) : null}
        {comprobantes.length > 0 ? (
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {comprobantes.map((c) => {
              const url = urls.get(c.storage_path) ?? null;
              const esImagen = (c.tipo_contenido ?? "").startsWith("image/") && !/hei[cf]/.test(c.tipo_contenido ?? "");
              const nombre = c.nombre_archivo ?? "Comprobante";
              const xml = esXml(c);
              return (
                <li key={c.id} className="flex items-center gap-3 rounded-xl p-2 ring-1 ring-foreground/10">
                  <a
                    href={url ?? undefined}
                    target={xml ? undefined : "_blank"}
                    rel="noopener noreferrer"
                    aria-disabled={!url}
                    className="flex min-h-16 min-w-0 flex-1 items-center gap-3 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    {esImagen && url ? (
                      // eslint-disable-next-line @next/next/no-img-element -- URL firmada temporal de Storage
                      <img src={url} alt={`Comprobante: ${nombre}`} className="size-16 shrink-0 rounded-lg object-cover" loading="lazy" />
                    ) : (
                      <span className="flex size-16 shrink-0 items-center justify-center rounded-lg bg-muted">
                        <FileText className="size-7 text-muted-foreground" aria-hidden="true" />
                      </span>
                    )}
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate text-sm font-medium">{nombre}</span>
                      <span className="text-sm text-muted-foreground">
                        {NOMBRE_TIPO_COMPROBANTE[c.tipo]}
                        {url ? null : " · no disponible"}
                      </span>
                      {url ? (
                        <span className="flex items-center gap-1 text-sm text-primary">
                          {xml ? (
                            <>
                              Descargar <Download className="size-3.5" aria-hidden="true" />
                            </>
                          ) : (
                            <>
                              Abrir <ExternalLink className="size-3.5" aria-hidden="true" />
                            </>
                          )}
                        </span>
                      ) : null}
                    </span>
                  </a>
                  {editable ? (
                    <BotonQuitarComprobante condominioId={condominio} comprobanteId={c.id} nombre={nombre} />
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : null}
        {editable ? <AgregarComprobantes condominioId={condominio} movimientoId={m.id} /> : null}
      </section>

      {editable ? (
        <div className="flex gap-3 border-t pt-4">
          <Link
            href={`/${condominio}/movimientos/${m.id}/editar`}
            className="flex h-12 flex-1 items-center justify-center gap-2 rounded-lg bg-primary text-base font-medium text-primary-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <Pencil className="size-5" aria-hidden="true" />
            Editar
          </Link>
          <BotonEliminarMovimiento condominioId={condominio} movimientoId={m.id} descripcion={m.descripcion} />
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          {estado === "cerrado"
            ? "Este mes está cerrado: el movimiento es de solo lectura."
            : rol === "comite"
              ? "Solo lectura."
              : "Este mes está en revisión: solo el administrador puede corregirlo."}
        </p>
      )}
    </div>
  );
}
