import type { Metadata } from "next";
import { Suspense } from "react";
import { ArrowDownCircle, ArrowUpCircle, ClipboardList } from "lucide-react";
import { EsqueletoPagina } from "@/components/app/esqueletos";
import { FormularioCondominio } from "@/components/configuracion/formulario-condominio";
import { TarjetaCatalogo, type ElementoCatalogo } from "@/components/configuracion/tarjeta-catalogo";
import { exigirRol } from "@/lib/auth/sesion";
import { colorSeguro } from "@/lib/color";
import { createClient } from "@/lib/supabase/server";
import { fraccionAUmbral } from "@/lib/validaciones/configuracion";

export const metadata: Metadata = { title: "Configuración · Condominios" };

type Props = { params: Promise<{ condominio: string }> };

export default function ConfiguracionPage({ params }: Props) {
  return (
    <Suspense fallback={<EsqueletoPagina />}>
      <Configuracion params={params} />
    </Suspense>
  );
}

async function Configuracion({ params }: Props) {
  const { condominio } = await params;
  // Solo el administrador (§3). RLS también bloquea a los demás roles.
  await exigirRol(condominio, ["administrador"]);

  const supabase = await createClient();
  const [datos, conceptos, cuentas, secciones] = await Promise.all([
    supabase
      .from("condominios")
      .select("nombre, color, logo_path, umbral_alerta")
      .eq("id", condominio)
      .maybeSingle(),
    supabase
      .from("conceptos_ingreso")
      .select("id, nombre, activo")
      .eq("condominio_id", condominio)
      .order("orden")
      .order("nombre"),
    supabase
      .from("cuentas_egreso")
      .select("id, nombre, activo, frecuencia")
      .eq("condominio_id", condominio)
      .order("orden")
      .order("nombre"),
    supabase
      .from("secciones_actividad")
      .select("id, nombre, activo")
      .eq("condominio_id", condominio)
      .order("orden")
      .order("nombre"),
  ]);

  if (datos.error || conceptos.error || cuentas.error || secciones.error) {
    throw new Error("No pudimos cargar la configuración.");
  }
  const condo = datos.data;
  if (!condo) throw new Error("No pudimos cargar la configuración.");

  let logoUrl: string | null = null;
  if (condo.logo_path) {
    const { data } = await supabase.storage.from("logos").createSignedUrl(condo.logo_path, 60 * 60);
    logoUrl = data?.signedUrl ?? null;
  }

  const umbral = fraccionAUmbral(Number(condo.umbral_alerta));

  return (
    <div className="flex flex-col gap-6 px-4 py-5 md:px-8 md:py-8">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">Configuración</h1>
        <p className="text-base text-muted-foreground">Datos del condominio y listas para clasificar.</p>
      </div>

      <section
        aria-labelledby="titulo-datos"
        className="flex flex-col gap-4 rounded-2xl bg-card p-4 ring-1 ring-foreground/10 md:max-w-2xl md:p-6"
      >
        <h2 id="titulo-datos" className="text-lg font-semibold">
          Datos del condominio
        </h2>
        <FormularioCondominio
          condominioId={condominio}
          nombreInicial={condo.nombre}
          colorInicial={colorSeguro(condo.color)}
          umbralInicial={umbral}
          logoUrl={logoUrl}
        />
      </section>

      <section aria-labelledby="titulo-catalogos" className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h2 id="titulo-catalogos" className="text-lg font-semibold">
            Catálogos
          </h2>
          <p className="text-sm text-muted-foreground">
            Toca una lista para abrirla. Lo que desactives deja de aparecer para elegir, pero los registros
            anteriores se conservan.
          </p>
        </div>
        <div className="grid gap-3 lg:grid-cols-2">
          <TarjetaCatalogo
            condominioId={condominio}
            catalogo="conceptos_ingreso"
            titulo="Conceptos de ingreso"
            descripcion="Para clasificar el dinero que entra (cuotas, multas, rentas…)."
            singular="concepto"
            elementos={(conceptos.data ?? []) as ElementoCatalogo[]}
            icono={<ArrowDownCircle className="size-5 text-emerald-700" aria-hidden="true" />}
          />
          <TarjetaCatalogo
            condominioId={condominio}
            catalogo="cuentas_egreso"
            titulo="Cuentas de egreso"
            descripcion="Para clasificar los gastos. La frecuencia ayuda a comparar contra el promedio."
            singular="cuenta"
            elementos={(cuentas.data ?? []) as ElementoCatalogo[]}
            icono={<ArrowUpCircle className="size-5 text-red-700" aria-hidden="true" />}
          />
          <TarjetaCatalogo
            condominioId={condominio}
            catalogo="secciones_actividad"
            titulo="Secciones de actividad"
            descripcion="Los apartados del reporte de actividades (obras, peticiones, proyectos…)."
            singular="sección"
            elementos={(secciones.data ?? []) as ElementoCatalogo[]}
            icono={<ClipboardList className="size-5 text-muted-foreground" aria-hidden="true" />}
          />
        </div>
      </section>
    </div>
  );
}
