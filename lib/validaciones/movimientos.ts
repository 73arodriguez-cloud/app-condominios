import { z } from "zod";
import { aCentavos, ErrorMonto } from "@/lib/calculos";

// Mismo esquema en el navegador (aviso inmediato) y en la Server Action (la
// regla real). Todos los campos son texto: así el formulario y el servidor
// ven exactamente lo mismo. Los montos se convierten con aCentavos en el servidor.

export const TIPOS_MOVIMIENTO = ["egreso", "ingreso"] as const;
export type TipoMovimiento = (typeof TIPOS_MOVIMIENTO)[number];

export const TIPOS_COMPROBANTE = ["factura", "recibo", "otro"] as const;
export type TipoComprobante = (typeof TIPOS_COMPROBANTE)[number];

export const NOMBRE_TIPO_COMPROBANTE: Record<TipoComprobante, string> = {
  factura: "Factura",
  recibo: "Recibo",
  otro: "Otro",
};

/** Monto escrito por la persona: mayor a cero, máximo 2 decimales útiles. */
export function campoMonto(opciones: { permitirNegativo?: boolean; permitirCero?: boolean } = {}) {
  return z
    .string()
    .trim()
    .min(1, "Escribe el monto.")
    .superRefine((valor, ctx) => {
      try {
        const centavos = aCentavos(valor, { permitirNegativo: opciones.permitirNegativo });
        if (!opciones.permitirCero && !opciones.permitirNegativo && centavos <= 0) {
          ctx.addIssue({ code: "custom", message: "El monto debe ser mayor a cero." });
        }
      } catch (e) {
        ctx.addIssue({
          code: "custom",
          message: e instanceof ErrorMonto ? e.message : "Ese monto no es válido. Ejemplo: 1,234.50",
        });
      }
    });
}

/** Fecha del selector nativo (AAAA-MM-DD), ya en hora de México. */
export const campoFecha = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Elige la fecha.")
  .refine((v) => {
    const [a, m, d] = v.split("-").map(Number);
    if (!a || !m || !d) return false;
    const f = new Date(Date.UTC(a, m - 1, d));
    return f.getUTCFullYear() === a && f.getUTCMonth() === m - 1 && f.getUTCDate() === d && a >= 2000 && a <= 2100;
  }, "Esa fecha no es válida.");

const textoOpcional = (max: number, nombre: string) =>
  z.string().trim().max(max, `${nombre} es demasiado largo (máximo ${max} caracteres).`);

export const esquemaMovimiento = z.object({
  tipo: z.enum(TIPOS_MOVIMIENTO, { error: "Elige si es ingreso o egreso." }),
  monto: campoMonto(),
  /** Cuenta de egreso o concepto de ingreso; "" = sin clasificar. */
  clasificacionId: z.union([z.literal(""), z.guid("Elige una cuenta válida.")]),
  fecha: campoFecha,
  descripcion: textoOpcional(500, "La descripción"),
  unidad: textoOpcional(50, "La unidad"),
  proveedor: textoOpcional(200, "El proveedor"),
  referencia: textoOpcional(100, "La referencia"),
  notas: textoOpcional(1000, "Las notas"),
  justificacion: textoOpcional(500, "La justificación"),
});

export type DatosMovimiento = z.infer<typeof esquemaMovimiento>;

/** Datos del comprobante ya subido a Storage, para registrar su fila. */
export const esquemaComprobante = z.object({
  storagePath: z.string().min(10).max(300),
  nombreArchivo: z.string().trim().max(255),
  tipoContenido: z.string().max(100),
  tamanoBytes: z.number().int().min(0).max(10 * 1024 * 1024),
  tipo: z.enum(TIPOS_COMPROBANTE),
});

export type DatosComprobante = z.infer<typeof esquemaComprobante>;

export const esquemaId = z.guid();

/** Respuesta común de las Server Actions. */
export type Resultado<T = undefined> =
  | ({ ok: true } & (T extends undefined ? object : { datos: T }))
  | { ok: false; error: string; campos?: Partial<Record<string, string>> };

/** Primer mensaje de error de cada campo, listo para mostrar. */
export function erroresDeCampos(error: z.ZodError): Partial<Record<string, string>> {
  const errores: Partial<Record<string, string>> = {};
  for (const issue of error.issues) {
    const campo = String(issue.path[0] ?? "");
    if (campo && !errores[campo]) errores[campo] = issue.message;
  }
  return errores;
}

// ---------------------------------------------------------------- Periodos

export const esquemaSaldoBanco = z.object({
  saldo: campoMonto({ permitirNegativo: true, permitirCero: true }),
});

export const esquemaAbrirMes = z.object({
  /** "AAAA-MM" del selector nativo de mes. */
  mes: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Elige el mes."),
  /** Solo se usa para el primer mes del condominio. */
  saldoInicial: z.string().trim(),
});

export const esquemaMotivo = z.object({
  motivo: z.string().trim().max(500, "El motivo es demasiado largo (máximo 500 caracteres)."),
});
