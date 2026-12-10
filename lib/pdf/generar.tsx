import "server-only";

import type { ComponentProps, ReactElement } from "react";
import { renderToBuffer, type Document } from "@react-pdf/renderer";
import { DocumentoActividades } from "@/lib/pdf/actividades/DocumentoActividades";
import { DocumentoFinanzas } from "@/lib/pdf/finanzas/DocumentoFinanzas";
import type { DatosActividades, DatosFinanzas } from "@/lib/pdf/tipos";

// renderToBuffer espera un <Document> directo; nuestras plantillas son
// componentes que devuelven <Document>, por eso el ajuste de tipo.
type ElementoDocumento = ReactElement<ComponentProps<typeof Document>>;

export async function generarPdfFinanzas(datos: DatosFinanzas): Promise<Buffer> {
  const documento = (<DocumentoFinanzas datos={datos} />) as ElementoDocumento;
  return renderToBuffer(documento);
}

export async function generarPdfActividades(datos: DatosActividades): Promise<Buffer> {
  const documento = (<DocumentoActividades datos={datos} />) as ElementoDocumento;
  return renderToBuffer(documento);
}
