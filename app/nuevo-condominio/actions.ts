"use server";

import { revalidatePath } from "next/cache";
import { obtenerUsuario } from "@/lib/auth/sesion";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { mensajeErrorBase, MENSAJE_SIN_SENAL } from "@/lib/supabase/errores";
import { esquemaNuevoCondominio } from "@/lib/validaciones/configuracion";
import { erroresDeCampos, type Resultado } from "@/lib/validaciones/movimientos";

// Crear un condominio nuevo. La función crear_condominio de la base exige que
// quien la llama ya sea administrador de algún condominio, lo deja como
// administrador del nuevo y carga los catálogos por defecto.

export async function crearCondominio(datos: {
  nombre: string;
  color: string;
}): Promise<Resultado<{ id: string }>> {
  if (!supabaseConfigurado()) {
    return { ok: false, error: "La app todavía no está conectada a su base de datos." };
  }
  const validado = esquemaNuevoCondominio.safeParse(datos);
  if (!validado.success) {
    return { ok: false, error: "Revisa los datos.", campos: erroresDeCampos(validado.error) };
  }

  try {
    const usuario = await obtenerUsuario();
    if (!usuario) return { ok: false, error: "Tu sesión terminó. Vuelve a entrar." };

    const supabase = await createClient();
    const { data, error } = await supabase.rpc("crear_condominio", {
      p_nombre: validado.data.nombre,
      p_color: validado.data.color.toLowerCase(),
    });
    if (error || !data) {
      if (error?.code === "42501") {
        return { ok: false, error: "Solo un administrador puede crear condominios nuevos." };
      }
      return { ok: false, error: mensajeErrorBase(error, "No pudimos crear el condominio.") };
    }
    revalidatePath("/", "layout");
    return { ok: true, datos: { id: data } };
  } catch {
    return { ok: false, error: MENSAJE_SIN_SENAL };
  }
}
