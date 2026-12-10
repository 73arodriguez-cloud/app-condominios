// Color principal del condominio (encabezado, PDF). Se valida antes de ponerlo
// en un `style` y se elige texto blanco o negro para mantener contraste AA.

export const COLOR_PREDETERMINADO = "#1d4ed8";

const HEX = /^#[0-9a-f]{6}$/i;

export function colorSeguro(color: string | null | undefined): string {
  return color && HEX.test(color) ? color : COLOR_PREDETERMINADO;
}

function luminancia(hex: string): number {
  const canal = (i: number) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * canal(1) + 0.7152 * canal(3) + 0.0722 * canal(5);
}

/** Texto legible sobre el color dado: blanco o casi negro (el de mayor contraste). */
export function colorTextoSobre(fondo: string): string {
  const l = luminancia(colorSeguro(fondo));
  const contrasteBlanco = 1.05 / (l + 0.05);
  const contrasteNegro = (l + 0.05) / 0.05;
  return contrasteBlanco >= contrasteNegro ? "#ffffff" : "#111827";
}

/** Iniciales para cuando el condominio no tiene logo ("Torre Alta" → "TA"). */
export function iniciales(nombre: string): string {
  const palabras = nombre.trim().split(/\s+/).filter(Boolean);
  const letras = palabras.slice(0, 2).map((p) => p[0]?.toUpperCase() ?? "");
  return letras.join("") || "C";
}
