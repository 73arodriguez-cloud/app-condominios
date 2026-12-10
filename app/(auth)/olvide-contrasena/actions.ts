"use server";

import { createClient } from "@/lib/supabase/server";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { urlSitio } from "@/lib/url-sitio";
import {
  erroresDeContrasena,
  esquemaOlvideContrasena,
  type EstadoContrasena,
} from "@/lib/validaciones/auth";

/** Mensaje neutro: no revela si el correo tiene cuenta. */
const AVISO =
  "Si ese correo tiene cuenta, en unos minutos te llegará un enlace para crear una contraseña nueva. Revisa también la carpeta de spam.";

export async function pedirEnlaceContrasena(
  _anterior: EstadoContrasena,
  formData: FormData,
): Promise<EstadoContrasena> {
  const correoEscrito = String(formData.get("correo") ?? "");
  if (!supabaseConfigurado()) {
    return { error: "La app todavía no está conectada a su base de datos.", correo: correoEscrito };
  }

  const validado = esquemaOlvideContrasena.safeParse({ correo: correoEscrito });
  if (!validado.success) return { campos: erroresDeContrasena(validado.error), correo: correoEscrito };

  try {
    const supabase = await createClient();
    const origen = urlSitio();
    const { error } = await supabase.auth.resetPasswordForEmail(validado.data.correo, {
      redirectTo: origen ? `${origen}/auth/confirm` : undefined,
    });
    // Límite de correos: es lo único que se avisa (no revela si existe la cuenta).
    if (error && (error.status === 429 || /rate limit/i.test(error.message))) {
      return {
        error: "Se pidieron demasiados enlaces seguidos. Espera unos minutos y vuelve a intentar.",
        correo: correoEscrito,
      };
    }
  } catch {
    return { error: "No pudimos conectar. Revisa tu señal e inténtalo de nuevo.", correo: correoEscrito };
  }

  return { aviso: AVISO, correo: correoEscrito };
}
