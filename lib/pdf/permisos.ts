// Quién puede ver cada PDF. Se usa en el servidor (Route Handler) y en la
// pantalla de Reportes. No tiene secretos. La base de datos (RLS) vuelve a
// aplicar las mismas reglas al leer los datos.

import type { Rol } from "@/lib/auth/roles";
import type { EstadoPeriodo, TipoReporte } from "@/lib/pdf/tipos";

/**
 * - Administrador: siempre.
 * - Comité: solo meses cerrados.
 * - Capturista: solo el de Actividades (no ve el reporte de Finanzas).
 * - Rol actividades: nunca (no debe recibir montos ni el PDF de Finanzas).
 */
export function puedeVerReporte(rol: Rol, tipo: TipoReporte, estado: EstadoPeriodo): boolean {
  switch (rol) {
    case "administrador":
      return true;
    case "comite":
      return estado === "cerrado";
    case "capturista":
      return tipo === "actividades";
    default:
      return false;
  }
}

/** Mensaje amable cuando no se puede ver un reporte. */
export function motivoSinAcceso(rol: Rol, tipo: TipoReporte): string {
  if (rol === "comite") return "El comité puede ver este reporte cuando el mes esté cerrado.";
  if (rol === "capturista" && tipo === "finanzas") {
    return "El reporte de finanzas solo lo ven el administrador y el comité.";
  }
  return "Tu rol no tiene acceso a este reporte.";
}

/** Solo el administrador guarda versiones (la base lo exige también). */
export function guardaVersiones(rol: Rol): boolean {
  return rol === "administrador";
}

/** Nombre del archivo (sin acentos ni espacios). Ej. "Reporte-finanzas-octubre-2026.pdf". */
export function nombreArchivoReporte(tipo: TipoReporte, nombrePeriodo: string): string {
  const periodo = nombrePeriodo
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, "-");
  return `Reporte-${tipo}-${periodo}.pdf`;
}
