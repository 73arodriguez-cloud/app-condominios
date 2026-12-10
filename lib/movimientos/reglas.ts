import type { Rol } from "@/lib/auth/roles";

// Reglas de interfaz (servidor y navegador). La regla REAL está en la base
// (RLS y triggers por estado del periodo); esto solo evita mostrar botones
// que de todos modos fallarían.

export type EstadoPeriodoTexto = "abierto" | "en_revision" | "cerrado";

export const NOMBRE_ESTADO: Record<EstadoPeriodoTexto, string> = {
  abierto: "Abierto",
  en_revision: "En revisión",
  cerrado: "Cerrado",
};

/** Clases de la etiqueta de estado (contraste AA sobre fondo claro). */
export const CLASE_ESTADO: Record<EstadoPeriodoTexto, string> = {
  abierto: "bg-emerald-100 text-emerald-900 ring-emerald-700/20",
  en_revision: "bg-amber-100 text-amber-900 ring-amber-700/20",
  cerrado: "bg-slate-200 text-slate-900 ring-slate-700/20",
};

export function puedeCapturar(rol: Rol): boolean {
  return rol === "administrador" || rol === "capturista";
}

/** ¿El rol puede crear o modificar movimientos de un mes con ese estado? */
export function puedeEditarEnEstado(estado: EstadoPeriodoTexto, rol: Rol): boolean {
  if (estado === "abierto") return puedeCapturar(rol);
  if (estado === "en_revision") return rol === "administrador";
  return false;
}

export const FILTROS_MOVIMIENTOS = [
  "todos",
  "ingresos",
  "egresos",
  "sin-clasificar",
  "sin-comprobante",
  "duplicados",
] as const;

export type FiltroMovimientos = (typeof FILTROS_MOVIMIENTOS)[number];

export const NOMBRE_FILTRO: Record<FiltroMovimientos, string> = {
  todos: "Todos",
  ingresos: "Ingresos",
  egresos: "Egresos",
  "sin-clasificar": "Sin clasificar",
  "sin-comprobante": "Sin comprobante",
  duplicados: "Posibles duplicados",
};

export function esFiltro(valor: unknown): valor is FiltroMovimientos {
  return typeof valor === "string" && (FILTROS_MOVIMIENTOS as readonly string[]).includes(valor);
}

/** Ruta de la lista de movimientos con mes y filtro. */
export function rutaMovimientos(
  condominioId: string,
  opciones: { periodo?: string | null; filtro?: FiltroMovimientos } = {},
): string {
  const params = new URLSearchParams();
  if (opciones.periodo) params.set("periodo", opciones.periodo);
  if (opciones.filtro && opciones.filtro !== "todos") params.set("filtro", opciones.filtro);
  const qs = params.toString();
  return `/${condominioId}/movimientos${qs ? `?${qs}` : ""}`;
}
