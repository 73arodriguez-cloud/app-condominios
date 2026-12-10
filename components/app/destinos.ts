import {
  ArrowLeftRight,
  CalendarDays,
  ClipboardList,
  Ellipsis,
  FileText,
  House,
  Settings,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { Rol } from "@/lib/auth/roles";

// Qué ve cada rol en la navegación. Ocultar una pestaña NO es seguridad:
// cada página vuelve a revisar el rol en el servidor y la base aplica RLS.
// Sin "use client": lo usan tanto la barra (navegador) como la página "Más" (servidor).

export type Destino = {
  /** Parte de la ruta después de /{condominio}. "" = Inicio. */
  segmento: string;
  etiqueta: string;
  Icono: LucideIcon;
  /** Explicación corta (se muestra en "Más"). */
  descripcion?: string;
};

const INICIO: Destino = { segmento: "", etiqueta: "Inicio", Icono: House };
const MOVIMIENTOS: Destino = { segmento: "movimientos", etiqueta: "Movimientos", Icono: ArrowLeftRight };
const ACTIVIDADES: Destino = { segmento: "actividades", etiqueta: "Actividades", Icono: ClipboardList };
const REPORTES: Destino = { segmento: "reportes", etiqueta: "Reportes", Icono: FileText };
const MAS: Destino = { segmento: "mas", etiqueta: "Más", Icono: Ellipsis };

const CONFIGURACION: Destino = {
  segmento: "configuracion",
  etiqueta: "Configuración",
  Icono: Settings,
  descripcion: "Logo, color, cuentas y conceptos",
};
const USUARIOS: Destino = {
  segmento: "usuarios",
  etiqueta: "Usuarios",
  Icono: Users,
  descripcion: "Invitar personas y asignar su rol",
};
const PERIODOS: Destino = {
  segmento: "periodos",
  etiqueta: "Periodos",
  Icono: CalendarDays,
  descripcion: "Abrir, cerrar y reabrir meses",
};

/** Barra inferior del celular (máximo 5). */
export const PESTANAS_POR_ROL: Record<Rol, Destino[]> = {
  administrador: [INICIO, MOVIMIENTOS, ACTIVIDADES, REPORTES, MAS],
  capturista: [INICIO, MOVIMIENTOS, ACTIVIDADES, MAS],
  actividades: [ACTIVIDADES, MAS],
  comite: [INICIO, REPORTES, ACTIVIDADES, MAS],
};

/** Opciones extra que aparecen dentro de "Más" (y en la barra lateral). */
export const EXTRAS_POR_ROL: Record<Rol, Destino[]> = {
  administrador: [CONFIGURACION, USUARIOS, PERIODOS],
  capturista: [],
  actividades: [],
  comite: [],
};

export function rutaDe(condominioId: string, segmento: string): string {
  return segmento ? `/${condominioId}/${segmento}` : `/${condominioId}`;
}
