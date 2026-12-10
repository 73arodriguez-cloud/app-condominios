"use client";

import { useRef, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Camera, ImageUp, LoaderCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { LogoCondominio } from "@/components/app/logo-condominio";
import { claseCampo } from "@/components/movimientos/clases";
import { AvisoError, ErrorCampo, SelectorColor, SIN_SENAL } from "@/components/configuracion/comunes";
import { createClient } from "@/lib/supabase/client";
import {
  esquemaDatosCondominio,
  LIMITE_LOGO_BYTES,
  TIPOS_LOGO,
} from "@/lib/validaciones/configuracion";
import { erroresDeCampos } from "@/lib/validaciones/movimientos";
import { guardarDatosCondominio, guardarLogo } from "@/app/(app)/[condominio]/configuracion/actions";

type Props = {
  condominioId: string;
  nombreInicial: string;
  colorInicial: string;
  umbralInicial: string;
  logoUrl: string | null;
};

/** Nombre, color y umbral de alerta del condominio. */
export function FormularioCondominio({ condominioId, nombreInicial, colorInicial, umbralInicial, logoUrl }: Props) {
  const router = useRouter();
  const [nombre, setNombre] = useState(nombreInicial);
  const [color, setColor] = useState(colorInicial);
  const [umbral, setUmbral] = useState(umbralInicial);
  const [campos, setCampos] = useState<Partial<Record<string, string>>>({});
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();

  function enviar(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const datos = { nombre, color, umbral };
    const r = esquemaDatosCondominio.safeParse(datos);
    if (!r.success) {
      setCampos(erroresDeCampos(r.error));
      return;
    }
    setCampos({});
    iniciar(async () => {
      const res = await guardarDatosCondominio(condominioId, datos).catch(() => null);
      if (!res || !res.ok) {
        setError(res?.error ?? SIN_SENAL);
        if (res && !res.ok && res.campos) setCampos(res.campos);
        return;
      }
      toast.success("Datos del condominio guardados.");
      router.refresh();
    });
  }

  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-5">
      <SelectorLogo condominioId={condominioId} nombre={nombre || nombreInicial} color={color} logoUrl={logoUrl} />

      <div className="flex flex-col gap-2">
        <label htmlFor="nombre-condominio" className="text-base font-medium">
          Nombre
        </label>
        <input
          id="nombre-condominio"
          type="text"
          autoComplete="off"
          value={nombre}
          onChange={(e) => setNombre(e.currentTarget.value)}
          aria-invalid={campos.nombre ? true : undefined}
          aria-describedby={campos.nombre ? "nombre-condominio-error" : undefined}
          className={claseCampo}
        />
        <ErrorCampo id="nombre-condominio-error" mensaje={campos.nombre} />
      </div>

      <SelectorColor id="color-condominio" valor={color} onCambio={setColor} error={campos.color} />

      <div className="flex flex-col gap-2">
        <label htmlFor="umbral-alerta" className="text-base font-medium">
          Avisarme cuando un gasto supere su promedio en
        </label>
        <div className="relative max-w-40">
          <input
            id="umbral-alerta"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={umbral}
            onChange={(e) => setUmbral(e.currentTarget.value)}
            aria-invalid={campos.umbral ? true : undefined}
            aria-describedby={campos.umbral ? "umbral-alerta-error" : "umbral-alerta-ayuda"}
            className={cn(claseCampo, "pr-9 text-lg tabular-nums")}
          />
          <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-lg text-muted-foreground">
            %
          </span>
        </div>
        {campos.umbral ? (
          <ErrorCampo id="umbral-alerta-error" mensaje={campos.umbral} />
        ) : (
          <p id="umbral-alerta-ayuda" className="text-sm text-muted-foreground">
            Ejemplo: con 40 %, si una cuenta suele costar $10,000 y este mes van $14,500, te avisamos.
          </p>
        )}
      </div>

      <AvisoError mensaje={error} />

      <Button type="submit" disabled={pendiente} className="h-12 w-full gap-2 text-base md:w-auto md:self-start md:px-8">
        {pendiente ? <LoaderCircle className="size-5 animate-spin" aria-hidden="true" /> : null}
        Guardar cambios
      </Button>
    </form>
  );
}

/** Logo: tomar foto o elegir archivo (PNG/JPG, máx. 2 MB). Se sube directo al bucket privado. */
function SelectorLogo({
  condominioId,
  nombre,
  color,
  logoUrl,
}: {
  condominioId: string;
  nombre: string;
  color: string;
  logoUrl: string | null;
}) {
  const router = useRouter();
  const camara = useRef<HTMLInputElement>(null);
  const archivo = useRef<HTMLInputElement>(null);
  const [vistaPrevia, setVistaPrevia] = useState<string | null>(null);
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function subir(original: File | undefined) {
    if (!original) return;
    setError(null);

    let file = original;
    let tipo = file.type.toLowerCase();
    if (tipo === "image/jpg") tipo = "image/jpeg";

    // Fotos de la cámara (pesadas o en HEIC): se comprimen a JPG. Un PNG ligero
    // se sube tal cual para no perder su fondo transparente.
    if (tipo.startsWith("image/") && (file.size > LIMITE_LOGO_BYTES || !(TIPOS_LOGO as readonly string[]).includes(tipo))) {
      try {
        const { default: imageCompression } = await import("browser-image-compression");
        const comprimido = await imageCompression(file, {
          maxWidthOrHeight: 1600,
          maxSizeMB: 0.5,
          useWebWorker: true,
          fileType: "image/jpeg",
          initialQuality: 0.85,
        });
        file = new File([comprimido], "logo.jpg", { type: "image/jpeg" });
        tipo = "image/jpeg";
      } catch {
        // Si no se pudo comprimir, se valida el original abajo.
      }
    }
    if (!(TIPOS_LOGO as readonly string[]).includes(tipo)) {
      setError("El logo debe ser una imagen PNG o JPG.");
      return;
    }
    if (file.size > LIMITE_LOGO_BYTES) {
      setError("El logo pesa más de 2 MB. Elige una imagen más ligera.");
      return;
    }

    const local = URL.createObjectURL(file);
    setVistaPrevia(local);
    setSubiendo(true);
    const extension = tipo === "image/png" ? "png" : "jpg";
    const ruta = `${condominioId}/logo-${Date.now()}.${extension}`;

    try {
      const supabase = createClient();
      const { error: errorSubida } = await supabase.storage.from("logos").upload(ruta, file, {
        contentType: tipo,
        cacheControl: "3600",
        upsert: false,
      });
      if (errorSubida) {
        setError(
          /size|large|413/i.test(errorSubida.message)
            ? "El logo pesa más de 2 MB. Elige una imagen más ligera."
            : /mime|type|415/i.test(errorSubida.message)
              ? "El logo debe ser una imagen PNG o JPG."
              : "No pudimos subir el logo. Inténtalo de nuevo.",
        );
        setVistaPrevia(null);
        return;
      }
      const r = await guardarLogo(condominioId, ruta).catch(() => null);
      if (!r || !r.ok) {
        await supabase.storage.from("logos").remove([ruta]).catch(() => undefined);
        setError(r?.error ?? SIN_SENAL);
        setVistaPrevia(null);
        return;
      }
      toast.success("Logo actualizado.");
      router.refresh();
    } catch {
      setError(SIN_SENAL);
      setVistaPrevia(null);
    } finally {
      setSubiendo(false);
      if (camara.current) camara.current.value = "";
      if (archivo.current) archivo.current.value = "";
    }
  }

  const claseBoton =
    "flex min-h-12 flex-1 items-center justify-center gap-2 rounded-lg px-3 text-base font-medium ring-1 ring-foreground/15 hover:bg-muted disabled:opacity-60 md:flex-none";

  return (
    <div className="flex flex-col gap-3">
      <p className="text-base font-medium">Logo</p>
      <div className="flex items-center gap-4">
        <div className="relative">
          <LogoCondominio
            nombre={nombre}
            color={color}
            logoUrl={vistaPrevia ?? logoUrl}
            className="size-20 rounded-xl text-xl ring-1 ring-foreground/10"
          />
          {subiendo ? (
            <span className="absolute inset-0 flex items-center justify-center rounded-xl bg-background/70">
              <LoaderCircle className="size-6 animate-spin" aria-hidden="true" />
              <span className="sr-only">Subiendo logo…</span>
            </span>
          ) : null}
        </div>
        <p className="text-sm text-muted-foreground">
          PNG o JPG de máximo 2 MB. Sale en el encabezado de la app y en los reportes PDF.
        </p>
      </div>
      <div className="flex gap-2">
        <button type="button" disabled={subiendo} onClick={() => camara.current?.click()} className={claseBoton}>
          <Camera className="size-5" aria-hidden="true" />
          Tomar foto
        </button>
        <button type="button" disabled={subiendo} onClick={() => archivo.current?.click()} className={claseBoton}>
          <ImageUp className="size-5" aria-hidden="true" />
          Elegir archivo
        </button>
      </div>
      <input
        ref={camara}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => subir(e.currentTarget.files?.[0])}
      />
      <input
        ref={archivo}
        type="file"
        accept="image/png,image/jpeg,.png,.jpg,.jpeg"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => subir(e.currentTarget.files?.[0])}
      />
      <AvisoError mensaje={error} />
    </div>
  );
}
