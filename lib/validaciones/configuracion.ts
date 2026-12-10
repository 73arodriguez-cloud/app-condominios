import { z } from "zod";
import { ROLES } from "@/lib/auth/roles";

// Mismos esquemas en el navegador (aviso inmediato) y en las Server Actions
// (la regla real). Configuración del condominio, catálogos y usuarios.

/** Colores sugeridos para el condominio (todos con buen contraste). */
export const COLORES_SUGERIDOS = [
  { valor: "#1d4ed8", nombre: "Azul" },
  { valor: "#047857", nombre: "Verde" },
  { valor: "#b91c1c", nombre: "Rojo" },
  { valor: "#7c3aed", nombre: "Morado" },
  { valor: "#c2410c", nombre: "Naranja" },
  { valor: "#334155", nombre: "Gris oscuro" },
] as const;

export const campoNombreCondominio = z
  .string()
  .trim()
  .min(2, "Escribe el nombre del condominio (mínimo 2 letras).")
  .max(120, "El nombre es demasiado largo (máximo 120 caracteres).");

export const campoColor = z
  .string()
  .trim()
  .regex(/^#[0-9a-fA-F]{6}$/, "Elige un color válido.");

/**
 * Umbral de alerta en porcentaje, como texto ("40" = 40 %).
 * La base lo guarda como fracción (0.40), entre 0 y 5 (500 %).
 */
export const campoUmbral = z
  .string()
  .trim()
  .min(1, "Escribe el porcentaje.")
  .regex(/^\d{1,3}([.,]\d{1,2})?$/, "Escribe solo el número, por ejemplo 40.")
  .refine((v) => {
    const n = Number(v.replace(",", "."));
    return n >= 1 && n <= 500;
  }, "Usa un porcentaje entre 1 y 500.");

/** "40" → 0.4 (fracción para numeric(5,4), sin errores de flotante). */
export function umbralAFraccion(porcentaje: string): number {
  const n = Number(porcentaje.trim().replace(",", "."));
  return Math.round(n * 100) / 10000;
}

/** 0.4 → "40" para mostrar en el campo. */
export function fraccionAUmbral(fraccion: number): string {
  const n = Math.round(Number(fraccion) * 10000) / 100;
  return String(n);
}

export const esquemaDatosCondominio = z.object({
  nombre: campoNombreCondominio,
  color: campoColor,
  umbral: campoUmbral,
});
export type DatosCondominio = z.infer<typeof esquemaDatosCondominio>;

export const esquemaNuevoCondominio = z.object({
  nombre: campoNombreCondominio,
  color: campoColor,
});

// ---------------------------------------------------------------- Catálogos

export const CATALOGOS = ["conceptos_ingreso", "cuentas_egreso", "secciones_actividad"] as const;
export type Catalogo = (typeof CATALOGOS)[number];

export const FRECUENCIAS = ["mensual", "bimestral", "eventual"] as const;
export type Frecuencia = (typeof FRECUENCIAS)[number];

export const NOMBRE_FRECUENCIA: Record<Frecuencia, string> = {
  mensual: "Mensual",
  bimestral: "Bimestral",
  eventual: "Eventual",
};

export const esquemaCatalogo = z.enum(CATALOGOS);

export const campoNombreCatalogo = z
  .string()
  .trim()
  .min(1, "Escribe el nombre.")
  .max(120, "El nombre es demasiado largo (máximo 120 caracteres).");

export const esquemaElementoCatalogo = z.object({
  nombre: campoNombreCatalogo,
  /** Solo para cuentas de egreso. */
  frecuencia: z.enum(FRECUENCIAS, { error: "Elige la frecuencia." }).optional(),
});

// ---------------------------------------------------------------- Usuarios

export const esquemaRol = z.enum(ROLES, { error: "Elige el rol." });

export const esquemaInvitacion = z.object({
  nombre: z
    .string()
    .trim()
    .min(2, "Escribe el nombre de la persona.")
    .max(120, "El nombre es demasiado largo (máximo 120 caracteres)."),
  correo: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, "Escribe el correo.")
    .max(254, "El correo es demasiado largo.")
    .pipe(z.email("Ese correo no parece válido. Ejemplo: nombre@correo.com")),
  rol: esquemaRol,
});
export type DatosInvitacion = z.infer<typeof esquemaInvitacion>;

/** Mensaje neutro tras invitar: no revela si el correo ya tenía cuenta. */
export const MENSAJE_INVITACION =
  "Listo. Si la persona aún no tiene cuenta, le llegará un correo de invitación.";

/** Qué puede hacer cada rol (texto de ayuda al invitar). */
export const DESCRIPCION_ROL: Record<(typeof ROLES)[number], string> = {
  administrador: "Todo: dinero, actividades, reportes, usuarios y configuración.",
  capturista: "Registra ingresos y egresos con comprobantes, y actividades.",
  actividades: "Solo la bitácora de actividades con fotos. No ve dinero.",
  comite: "Consulta y revisa los reportes del mes. No modifica nada.",
};

// ---------------------------------------------------------------- Logo

export const TIPOS_LOGO = ["image/png", "image/jpeg"] as const;
export const LIMITE_LOGO_BYTES = 2 * 1024 * 1024;
