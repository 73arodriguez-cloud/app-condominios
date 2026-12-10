import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { EsqueletoPagina } from "@/components/app/esqueletos";
import { FormularioMovimiento } from "@/components/movimientos/formulario-movimiento";
import { exigirRol } from "@/lib/auth/sesion";
import { aCentavos, aPesos } from "@/lib/calculos";
import { obtenerCatalogosConUso } from "@/lib/movimientos/consultas";
import { puedeEditarEnEstado } from "@/lib/movimientos/reglas";
import { createClient } from "@/lib/supabase/server";
import { esquemaId, type DatosMovimiento } from "@/lib/validaciones/movimientos";

export const metadata: Metadata = { title: "Editar movimiento · Condominios" };

type Props = { params: Promise<{ condominio: string; id: string }> };

export default function EditarMovimientoPage({ params }: Props) {
  return (
    <Suspense fallback={<EsqueletoPagina />}>
      <EditarMovimiento params={params} />
    </Suspense>
  );
}

async function EditarMovimiento({ params }: Props) {
  const { condominio, id } = await params;
  const { rol } = await exigirRol(condominio, ["administrador", "capturista"]);
  if (!esquemaId.safeParse(id).success) notFound();

  const supabase = await createClient();
  const { data: m, error } = await supabase
    .from("movimientos")
    .select(
      "id, fecha, tipo, descripcion, monto, unidad, proveedor, referencia, notas, justificacion_sin_comprobante, concepto_ingreso_id, cuenta_egreso_id, periodo:periodos!movimientos_periodo_fk(estado)",
    )
    .eq("id", id)
    .eq("condominio_id", condominio)
    .maybeSingle();
  if (error) throw new Error("No pudimos cargar el movimiento.");
  if (!m || !m.periodo) redirect(`/${condominio}/movimientos`);

  const detalle = `/${condominio}/movimientos/${m.id}`;
  if (!puedeEditarEnEstado(m.periodo.estado, rol)) redirect(detalle);

  const clasificacionId = (m.tipo === "egreso" ? m.cuenta_egreso_id : m.concepto_ingreso_id) ?? "";
  const { cuentas, conceptos } = await obtenerCatalogosConUso(condominio, clasificacionId ? [clasificacionId] : []);

  const valores: DatosMovimiento = {
    tipo: m.tipo,
    monto: aPesos(aCentavos(m.monto)),
    clasificacionId,
    fecha: m.fecha,
    descripcion: m.descripcion,
    unidad: m.unidad ?? "",
    proveedor: m.proveedor ?? "",
    referencia: m.referencia ?? "",
    notas: m.notas ?? "",
    justificacion: m.justificacion_sin_comprobante ?? "",
  };

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4 px-4 pt-3 md:px-8 md:py-8">
      <div className="flex items-center gap-2">
        <Link
          href={detalle}
          className="-ml-2 flex size-11 items-center justify-center rounded-full outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
          aria-label="Volver al movimiento"
        >
          <ArrowLeft className="size-6" aria-hidden="true" />
        </Link>
        <h1 className="text-xl font-semibold">Editar movimiento</h1>
      </div>
      <FormularioMovimiento
        condominioId={condominio}
        modo="editar"
        movimientoId={m.id}
        valores={valores}
        cuentas={cuentas}
        conceptos={conceptos}
        rutaCancelar={detalle}
      />
    </div>
  );
}
