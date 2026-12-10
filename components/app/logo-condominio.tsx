import { cn } from "@/lib/utils";
import { colorSeguro, colorTextoSobre, iniciales } from "@/lib/color";

/**
 * Logo del condominio (URL firmada de Storage) o, si no tiene, sus iniciales
 * sobre el color del condominio.
 */
export function LogoCondominio({
  nombre,
  color,
  logoUrl,
  className,
  sobreColor = false,
}: {
  nombre: string;
  color: string | null;
  logoUrl: string | null;
  className?: string;
  /** true cuando va encima de un fondo del color del condominio (encabezado). */
  sobreColor?: boolean;
}) {
  if (logoUrl) {
    return (
      // URL firmada que vence: no conviene pasarla por next/image (lo guardaría en caché).
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={logoUrl}
        alt={`Logo de ${nombre}`}
        className={cn("size-10 shrink-0 rounded-lg bg-white object-contain p-0.5", className)}
      />
    );
  }

  const fondo = colorSeguro(color);
  const texto = colorTextoSobre(fondo);
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex size-10 shrink-0 items-center justify-center rounded-lg text-sm font-semibold",
        className,
      )}
      style={
        sobreColor
          ? { backgroundColor: texto, color: fondo }
          : { backgroundColor: fondo, color: texto }
      }
    >
      {iniciales(nombre)}
    </span>
  );
}
