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
