"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { supabaseConfigurado } from "@/lib/supabase/config";
import {
  erroresPorCampo,
  esquemaInicioSesion,
  type EstadoInicioSesion,
} from "@/lib/validaciones/auth";

export async function iniciarSesion(
  _estadoAnterior: EstadoInicioSesion,
  formData: FormData,
): Promise<EstadoInicioSesion> {
  const correoEscrito = String(formData.get("correo") ?? "");

  if (!supabaseConfigurado()) {
    return {
      error: "La app todavía no está conectada a su base de datos.",
      correo: correoEscrito,
    };
  }

  const resultado = esquemaInicioSesion.safeParse({
    correo: formData.get("correo") ?? "",
    contrasena: formData.get("contrasena") ?? "",
  });

  if (!resultado.success) {
    return { campos: erroresPorCampo(resultado.error), correo: correoEscrito };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: resultado.data.correo,
    password: resultado.data.contrasena,
  });

  if (error) {
    return { error: mensajeDeError(error), correo: correoEscrito };
  }

  // "/" decide a qué condominio entra (o muestra el selector).
  redirect("/");
}

function mensajeDeError(error: { code?: string; status?: number; message?: string }): string {
  switch (error.code) {
    case "invalid_credentials":
      return "Correo o contraseña incorrectos.";
    case "email_not_confirmed":
      return "Tu correo aún no está confirmado. Busca el correo de invitación en tu bandeja de entrada.";
    case "user_banned":
      return "Tu acceso está suspendido. Habla con el administrador.";
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":
      return "Demasiados intentos seguidos. Espera un minuto y vuelve a intentar.";
  }
  if (error.status === 400 || /invalid login credentials/i.test(error.message ?? "")) {
    return "Correo o contraseña incorrectos.";
  }
  if (error.status === 429) {
    return "Demasiados intentos seguidos. Espera un minuto y vuelve a intentar.";
  }
  return "No pudimos conectar. Revisa tu señal e inténtalo de nuevo.";
}
