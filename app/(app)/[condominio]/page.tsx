import type { Metadata } from "next";
import { Suspense } from "react";
import { ListTodo, Wallet } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EsqueletoPagina } from "@/components/app/esqueletos";
import { exigirRol, obtenerNombreUsuario } from "@/lib/auth/sesion";
import { NOMBRE_ROL } from "@/lib/auth/roles";

export const metadata: Metadata = { title: "Inicio · Condominios" };

type Props = { params: Promise<{ condominio: string }> };

// Inicio provisional (Etapa 0/1). Las tarjetas se llenan con datos reales
// cuando existan los movimientos; el dinero se calculará con lib/calculos.
export default function InicioPage({ params }: Props) {
  return (
    <Suspense fallback={<EsqueletoPagina />}>
      <Inicio params={params} />
    </Suspense>
  );
}

async function Inicio({ params }: Props) {
  const { condominio } = await params;
  // El rol `actividades` no tiene Inicio (muestra dinero): va a Actividades.
  const { rol } = await exigirRol(condominio, ["administrador", "capturista", "comite"]);
  const nombre = await obtenerNombreUsuario();

  return (
    <div className="flex flex-col gap-5 px-4 py-5 md:px-8 md:py-8">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold text-balance">
          {nombre ? `Hola, ${nombre}` : "Hola"}
        </h1>
        <p className="text-base text-muted-foreground">
          Entraste como <span className="font-medium text-foreground">{NOMBRE_ROL[rol]}</span>
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-full bg-(--condominio)/15">
                <Wallet className="size-5" aria-hidden="true" />
              </span>
              <CardTitle className="text-lg">Saldo del mes</CardTitle>
            </div>
            <CardDescription className="text-base">
              Aquí verás el saldo inicial, los ingresos, los egresos y el saldo final del mes.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold text-muted-foreground tabular-nums">—</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-full bg-(--condominio)/15">
                <ListTodo className="size-5" aria-hidden="true" />
              </span>
              <CardTitle className="text-lg">Pendientes</CardTitle>
            </div>
            <CardDescription className="text-base">
              Aquí aparecerán los egresos sin comprobante y lo que falta revisar.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-base text-muted-foreground">Por ahora no hay nada pendiente.</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
