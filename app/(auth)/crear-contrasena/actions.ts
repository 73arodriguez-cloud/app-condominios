"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { supabaseConfigurado } from "@/lib/supabase/config";
import {
  erroresDeContrasena,
  esquemaCrearContrasena,
  type EstadoContrasena,
} from "@/lib/validaciones/auth";

export async function crearContrasena(
  _anterior: EstadoContrasena,
  formData: FormData,
): Promise<EstadoContrasena> {
  if (!supabaseConfigurado()) {
    return { error: "La app todavía no está conectada a su base de datos." };
  }

  const validado = esquemaCrearContrasena.safeParse({
    contrasena: String(formData.get("contrasena") ?? ""),
    confirmacion: String(formData.get("confirmacion") ?? ""),
  });
  if (!validado.success) return { campos: erroresDeContrasena(validado.error) };

  let ok = false;
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    if (!data?.claims?.sub) {
      return { error: "El enlace ya venció. Pide al administrador que te invite de nuevo o usa “¿Olvidaste tu contraseña?”." };
    }

    const { error } = await supabase.auth.updateUser({ password: validado.data.contrasena });
    if (error) return { error: mensajeDeError(error) };
    ok = true;
  } catch {
    return { error: "No pudimos conectar. Revisa tu señal e inténtalo de nuevo." };
  }

  if (ok) redirect("/");
  return {};
}

function mensajeDeError(error: { code?: string; status?: number; message?: string }): string {
  switch (error.code) {
    case "same_password":
      return "Esa ya es tu contraseña. Escribe una diferente.";
    case "weak_password":
      return "Esa contraseña es muy fácil de adivinar. Usa una más larga, con letras y números.";
    case "session_not_found":
    case "session_expired":
      return "El enlace ya venció. Pide uno nuevo con “¿Olvidaste tu contraseña?”.";
    case "over_request_rate_limit":
      return "Demasiados intentos seguidos. Espera un minuto y vuelve a intentar.";
  }
  if (error.status === 429) return "Demasiados intentos seguidos. Espera un minuto y vuelve a intentar.";
  return "No pudimos guardar tu contraseña. Inténtalo de nuevo.";
}
