import type { Rol } from "@/lib/auth/roles";
import type { EstadoPeriodoTexto } from "@/lib/movimientos/reglas";

// Reglas de interfaz de la bitácora (servidor y navegador). La regla REAL está
// en la base (RLS, políticas de Storage y candado por estado del mes); esto
// solo evita mostrar botones que de todos modos fallarían.

/** Solo administrador y capturista ven y capturan el dinero de una actividad. */
export function veDineroDeActividad(rol: Rol): boolean {
  return rol === "administrador" || rol === "capturista";
}

/** ¿Puede dar de alta actividades? (El comité solo lee.) */
export function puedeCrearActividad(rol: Rol): boolean {
  return rol === "administrador" || rol === "capturista" || rol === "actividades";
}

/** ¿El mes admite cambios en la bitácora para este rol? */
export function mesAdmiteActividades(estado: EstadoPeriodoTexto, rol: Rol): boolean {
  if (estado === "abierto") return puedeCrearActividad(rol);
  if (estado === "en_revision") return rol === "administrador";
  return false;
}

type DatosPermiso = {
  rol: Rol;
  usuarioId: string;
  creadoPor: string | null;
  estadoPeriodo: EstadoPeriodoTexto;
};

/** Editar: administrador y capturista cualquiera; rol actividades solo las suyas. */
export function puedeEditarActividad({ rol, usuarioId, creadoPor, estadoPeriodo }: DatosPermiso): boolean {
  if (!mesAdmiteActividades(estadoPeriodo, rol)) return false;
  if (rol === "actividades") return creadoPor === usuarioId;
  return rol === "administrador" || rol === "capturista";
}

/** Borrar: como editar, pero el rol actividades solo borra sus borradores. */
export function puedeBorrarActividad(datos: DatosPermiso & { estado: "borrador" | "lista" }): boolean {
  if (!puedeEditarActividad(datos)) return false;
  if (datos.rol === "actividades") return datos.estado === "borrador";
  return true;
}

/** Ruta de la lista de actividades con el mes elegido. */
export function rutaActividades(condominioId: string, periodoId?: string | null): string {
  return `/${condominioId}/actividades${periodoId ? `?periodo=${encodeURIComponent(periodoId)}` : ""}`;
}
