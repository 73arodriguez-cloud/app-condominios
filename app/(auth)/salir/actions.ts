"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { supabaseConfigurado } from "@/lib/supabase/config";

/** Cierra la sesión en este dispositivo y vuelve a la pantalla de inicio de sesión. */
export async function cerrarSesion(): Promise<void> {
  if (supabaseConfigurado()) {
    const supabase = await createClient();
    await supabase.auth.signOut({ scope: "local" });
  }
  redirect("/iniciar-sesion");
}
