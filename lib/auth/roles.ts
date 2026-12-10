// Roles de la app y su nombre en español. Se puede importar desde el servidor
// y desde el navegador (no tiene secretos).

export const ROLES = ["administrador", "capturista", "actividades", "comite"] as const;

export type Rol = (typeof ROLES)[number];

export const NOMBRE_ROL: Record<Rol, string> = {
  administrador: "Administrador",
  capturista: "Capturista",
  actividades: "Actividades",
  comite: "Comité",
};

export function esRol(valor: unknown): valor is Rol {
  return typeof valor === "string" && (ROLES as readonly string[]).includes(valor);
}

/** Roles que pueden ver montos y movimientos (el rol `actividades` nunca). */
export const ROLES_CON_DINERO: readonly Rol[] = ["administrador", "capturista", "comite"];

/** Pantalla de inicio de cada rol dentro del condominio. */
export function rutaInicioDeRol(condominioId: string, rol: Rol): string {
  return rol === "actividades" ? `/${condominioId}/actividades` : `/${condominioId}`;
}
