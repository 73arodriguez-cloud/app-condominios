import "server-only";

import { Font } from "@react-pdf/renderer";

// Piezas compartidas por las dos plantillas de PDF.
//
// FUENTE: se usa Helvetica, que viene integrada en react-pdf (no hay que
// descargar ni guardar archivos de fuente). Usa la codificación WinAnsi
// (Latin-1), que incluye á é í ó ú ü ñ Ñ ¿ ¡: "Señalización, administración,
// jardinería" se ve bien. NO incluye emojis ni algunos símbolos raros; si
// algún día hace falta, registrar una fuente TTF local con Font.register.

export const FUENTE = "Helvetica";
export const FUENTE_NEGRITA = "Helvetica-Bold";

export const COLORES = {
  texto: "#111827",
  suave: "#6b7280",
  borde: "#e5e7eb",
  fondoSuave: "#f9fafb",
  ingreso: "#15803d",
  egreso: "#b91c1c",
} as const;

// react-pdf corta palabras con reglas del inglés ("admi-nistración"): en
// español se ve mal, así que las palabras no se parten.
Font.registerHyphenationCallback((palabra) => [palabra]);

/** "octubre 2026" → "Octubre 2026". */
export function capitalizar(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

const FORMATO_COMPACTO = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
  notation: "compact",
  maximumFractionDigits: 1,
});

/**
 * Etiqueta corta para el eje de la gráfica ("$350 mil", "$1.2 M").
 * Solo para mostrar: el resultado nunca se vuelve a sumar.
 */
export function formatoCompacto(centavos: number): string {
  return FORMATO_COMPACTO.format(centavos / 100);
}

/** Texto del pie de página: "Página 2 de 5". */
export function textoPagina({
  pageNumber,
  totalPages,
}: {
  pageNumber: number;
  totalPages: number;
}): string {
  return `Página ${pageNumber} de ${totalPages}`;
}
