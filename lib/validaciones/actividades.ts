import { z } from "zod";
import { aCentavos, ErrorMonto } from "@/lib/calculos";
import { campoFecha } from "@/lib/validaciones/movimientos";

export { erroresDeCampos, esquemaId, type Resultado } from "@/lib/validaciones/movimientos";

// Mismo esquema en el navegador (aviso inmediato) y en la Server Action (la
// regla real). La bitácora NO lleva dinero: el bloque "Dinero relacionado"
// tiene su propio esquema y solo lo usan administrador y capturista.

export const ESTADOS_ACTIVIDAD = ["borrador", "lista"] as const;
export type EstadoActividad = (typeof ESTADOS_ACTIVIDAD)[number];

export const NOMBRE_ESTADO_ACTIVIDAD: Record<EstadoActividad, string> = {
  borrador: "Borrador",
  lista: "Lista",
};

export const MAX_FOTOS = 20;
export const MAX_PIE = 300;

export const esquemaActividad = z.object({
  seccionId: z.guid("Elige la sección."),
  fecha: campoFecha,
  titulo: z
    .string()
    .trim()
    .min(1, "Escribe el título.")
    .max(200, "El título es demasiado largo (máximo 200 caracteres)."),
  descripcion: z.string().trim().max(4000, "La descripción es demasiado larga (máximo 4000 caracteres)."),
  /** Switch "Lista para el reporte". */
  lista: z.boolean(),
});

export type DatosActividad = z.infer<typeof esquemaActividad>;

/** Pie de foto opcional. */
export const esquemaPie = z.string().trim().max(MAX_PIE, `El pie de foto es demasiado largo (máximo ${MAX_PIE} caracteres).`);

/** Datos de la foto ya subida a Storage, para registrar su fila en `evidencias`. */
export const esquemaEvidencia = z.object({
  storagePath: z.string().min(10).max(300),
  nombreArchivo: z.string().trim().max(255),
  tipoContenido: z.string().max(100),
  tamanoBytes: z.number().int().min(0).max(10 * 1024 * 1024),
  pie: esquemaPie,
  orden: z.number().int().min(0).max(100000),
});

export type DatosEvidencia = z.infer<typeof esquemaEvidencia>;

export const esquemaPies = z
  .array(z.object({ id: z.guid(), pie: esquemaPie }))
  .max(200);

export const esquemaDireccion = z.enum(["arriba", "abajo"]);
export type Direccion = z.infer<typeof esquemaDireccion>;

/**
 * Dinero relacionado (solo administrador y capturista). Ambos opcionales:
 * vacíos = la actividad no tiene dinero relacionado.
 */
export const esquemaFinanzas = z.object({
  monto: z
    .string()
    .trim()
    .superRefine((valor, ctx) => {
      if (valor === "") return;
      try {
        if (aCentavos(valor) <= 0) ctx.addIssue({ code: "custom", message: "El monto debe ser mayor a cero." });
      } catch (e) {
        ctx.addIssue({
          code: "custom",
          message: e instanceof ErrorMonto ? e.message : "Ese monto no es válido. Ejemplo: 1,234.50",
        });
      }
    }),
  movimientoId: z.union([z.literal(""), z.guid("Elige un movimiento válido.")]),
});

export type DatosFinanzas = z.infer<typeof esquemaFinanzas>;
