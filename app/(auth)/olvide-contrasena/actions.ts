"use server";

import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { supabaseConfigurado } from "@/lib/supabase/config";
import {
  erroresDeContrasena,
  esquemaOlvideContrasena,
  type EstadoContrasena,
} from "@/lib/validaciones/auth";

/** Mensaje neutro: no revela si el correo tiene cuenta. */
const AVISO =
  "Si ese correo tiene cuenta, en unos minutos te llegará un enlace para crear una contraseña nueva. Revisa también la carpeta de spam.";

async function origenDeLaApp(): Promise<string | null> {
  const h = await headers();
  const origen = h.get("origin");
  if (origen && /^https?:\/\/[^/]+$/.test(origen)) return origen;
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (!host) return null;
  const protocolo = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${protocolo}://${host}`;
}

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
    const origen = await origenDeLaApp();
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
