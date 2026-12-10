"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LogoCondominio } from "@/components/app/logo-condominio";
import { claseCampo } from "@/components/movimientos/clases";
import { AvisoError, ErrorCampo, SelectorColor, SIN_SENAL } from "@/components/configuracion/comunes";
import { COLORES_SUGERIDOS, esquemaNuevoCondominio } from "@/lib/validaciones/configuracion";
import { erroresDeCampos } from "@/lib/validaciones/movimientos";
import { crearCondominio } from "@/app/nuevo-condominio/actions";

export function FormularioNuevoCondominio() {
  const router = useRouter();
  const [nombre, setNombre] = useState("");
  const [color, setColor] = useState<string>(COLORES_SUGERIDOS[0].valor);
  const [campos, setCampos] = useState<Partial<Record<string, string>>>({});
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();

  function enviar(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const datos = { nombre, color };
    const r = esquemaNuevoCondominio.safeParse(datos);
    if (!r.success) {
      setCampos(erroresDeCampos(r.error));
      return;
    }
    setCampos({});
    iniciar(async () => {
      const res = await crearCondominio(datos).catch(() => null);
      if (!res || !res.ok) {
        setError(res?.error ?? SIN_SENAL);
        if (res && !res.ok && res.campos) setCampos(res.campos);
        return;
      }
      toast.success("Condominio creado. Ya tiene las cuentas y conceptos de siempre.");
      router.push(`/${res.datos.id}/configuracion`);
    });
  }

  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-5">
      <div className="flex items-center gap-3 rounded-2xl bg-muted/50 p-4">
        <LogoCondominio nombre={nombre || "Nuevo"} color={color} logoUrl={null} className="size-12 text-base" />
        <p className="min-w-0 truncate text-lg font-medium">{nombre.trim() || "Nombre del condominio"}</p>
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="nuevo-nombre" className="text-base font-medium">
          Nombre
        </label>
        <input
          id="nuevo-nombre"
          type="text"
          autoComplete="off"
          autoCapitalize="words"
          autoFocus
          value={nombre}
          onChange={(e) => setNombre(e.currentTarget.value)}
          aria-invalid={campos.nombre ? true : undefined}
          aria-describedby={campos.nombre ? "nuevo-nombre-error" : undefined}
          className={claseCampo}
        />
        <ErrorCampo id="nuevo-nombre-error" mensaje={campos.nombre} />
      </div>

      <SelectorColor id="nuevo-color" valor={color} onCambio={setColor} error={campos.color} />

      <p className="text-sm text-muted-foreground">
        Se crea con las cuentas de egreso, conceptos de ingreso y secciones de actividad de siempre. Después
        puedes subir el logo y ajustar las listas en Configuración.
      </p>

      <AvisoError mensaje={error} />

      <Button type="submit" disabled={pendiente} className="h-12 w-full gap-2 text-base md:w-auto md:self-start md:px-8">
        {pendiente ? <LoaderCircle className="size-5 animate-spin" aria-hidden="true" /> : null}
        Crear condominio
      </Button>
    </form>
  );
}
