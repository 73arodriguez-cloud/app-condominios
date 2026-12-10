import { z } from "zod";

// Mismo esquema en el navegador (aviso inmediato) y en el servidor (la regla real).
export const esquemaInicioSesion = z.object({
  correo: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, "Escribe tu correo.")
    .pipe(z.email("Ese correo no parece válido. Revisa que tenga @ y punto.")),
  contrasena: z.string().min(1, "Escribe tu contraseña.").max(200, "La contraseña es demasiado larga."),
});

export type DatosInicioSesion = z.infer<typeof esquemaInicioSesion>;

export type ErroresCampos = Partial<Record<keyof DatosInicioSesion, string>>;

/** Respuesta de la Server Action de inicio de sesión. */
export type EstadoInicioSesion = {
  error?: string;
  campos?: ErroresCampos;
  /** Correo escrito, para no obligar a teclearlo otra vez si algo falla. */
  correo?: string;
};

/** Correo para "¿Olvidaste tu contraseña?". */
export const esquemaOlvideContrasena = z.object({
  correo: esquemaInicioSesion.shape.correo,
});

/** Contraseña nueva (invitación o recuperación). */
export const esquemaCrearContrasena = z
  .object({
    contrasena: z
      .string()
      .min(8, "Usa al menos 8 caracteres.")
      .max(72, "La contraseña es demasiado larga (máximo 72 caracteres)."),
    confirmacion: z.string().min(1, "Escribe otra vez la contraseña."),
  })
  .refine((d) => d.contrasena === d.confirmacion, {
    path: ["confirmacion"],
    message: "Las dos contraseñas no son iguales.",
  });

/** Respuesta de las Server Actions de contraseña. */
export type EstadoContrasena = {
  error?: string;
  /** Mensaje de éxito (neutro) para mostrar. */
  aviso?: string;
  campos?: Partial<Record<"correo" | "contrasena" | "confirmacion", string>>;
  correo?: string;
};

/** Primer mensaje de error por campo para cualquier formulario de este archivo. */
export function erroresDeContrasena(error: z.ZodError): EstadoContrasena["campos"] {
  const errores: NonNullable<EstadoContrasena["campos"]> = {};
  for (const issue of error.issues) {
    const campo = issue.path[0];
    if ((campo === "correo" || campo === "contrasena" || campo === "confirmacion") && !errores[campo]) {
      errores[campo] = issue.message;
    }
  }
  return errores;
}

/** Primer mensaje de error de cada campo, listo para mostrar. */
export function erroresPorCampo(error: z.ZodError): ErroresCampos {
  const errores: ErroresCampos = {};
  for (const issue of error.issues) {
    const campo = issue.path[0];
    if ((campo === "correo" || campo === "contrasena") && !errores[campo]) {
      errores[campo] = issue.message;
    }
  }
  return errores;
}
