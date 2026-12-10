"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { permisoAccion } from "@/lib/auth/permiso-accion";
import { obtenerUsuario } from "@/lib/auth/sesion";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { mensajeErrorBase, MENSAJE_SIN_SENAL } from "@/lib/supabase/errores";
import { esquemaInvitacion, esquemaRol } from "@/lib/validaciones/configuracion";
import { erroresDeCampos, esquemaId, type Resultado } from "@/lib/validaciones/movimientos";
import type { Rol } from "@/lib/auth/roles";

// Usuarios del condominio. Solo el administrador (§3).
// - La llave service_role (createAdminClient) SOLO se usa aquí, en el servidor,
//   después de confirmar que quien llama es administrador, y SOLO para enviar la
//   invitación por correo. La membresía se crea con el cliente del usuario
//   (RPC agregar_miembro), así RLS y la auditoría registran quién lo hizo.

const SOLO_ADMIN = ["administrador"] as const;

const MENSAJE_PROPIO =
  "No puedes cambiar tu propio acceso. Pide a otro administrador que lo haga.";

/** ¿La membresía es de quien está usando la app? (para no quitarse el acceso por error). */
async function esMembresiaPropia(condominioId: string, membresiaId: string, usuarioId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("membresias")
    .select("user_id")
    .eq("id", membresiaId)
    .eq("condominio_id", condominioId)
    .maybeSingle();
  return data?.user_id === usuarioId;
}

const MENSAJE_ULTIMO_ADMIN =
  "El condominio debe conservar al menos un administrador activo. Primero da el rol de administrador a otra persona.";

function refrescar(condominioId: string) {
  revalidatePath(`/${condominioId}/usuarios`);
}

/** Traduce los errores propios de membresías (último administrador). */
function mensajeMembresia(error: { code?: string | null; message?: string | null } | null, porDefecto: string) {
  if (error?.message && /al menos un administrador/i.test(error.message)) return MENSAJE_ULTIMO_ADMIN;
  return mensajeErrorBase(error, porDefecto);
}

/** Origen de la app (http://localhost:3000, https://….vercel.app) para el enlace del correo. */
async function origenDeLaApp(): Promise<string | null> {
  const h = await headers();
  const origen = h.get("origin");
  if (origen && /^https?:\/\/[^/]+$/.test(origen)) return origen;
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (!host) return null;
  const protocolo = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${protocolo}://${host}`;
}

export async function invitarPersona(
  condominioId: string,
  datos: { nombre: string; correo: string; rol: string },
): Promise<Resultado> {
  // 1. Quien llama debe ser administrador ACTIVO de este condominio.
  const permiso = await permisoAccion(condominioId, SOLO_ADMIN);
  if (!permiso.ok) return permiso;

  const validado = esquemaInvitacion.safeParse(datos);
  if (!validado.success) {
    return { ok: false, error: "Revisa los datos.", campos: erroresDeCampos(validado.error) };
  }
  const { nombre, correo, rol } = validado.data;

  try {
    const yo = await obtenerUsuario();
    if (yo?.email && yo.email.toLowerCase() === correo) {
      return { ok: false, error: "Ese es tu propio correo. Tú ya tienes acceso.", campos: { correo: "Es tu correo." } };
    }

    const supabase = await createClient();

    // 2. Si la cuenta ya existe, basta con darle acceso (cliente del usuario).
    const primero = await supabase.rpc("agregar_miembro", {
      p_condominio: condominioId,
      p_correo: correo,
      p_rol: rol,
    });
    if (!primero.error) {
      refrescar(condominioId);
      return { ok: true };
    }
    if (primero.error.hint !== "usuario_no_existe") {
      return { ok: false, error: mensajeMembresia(primero.error, "No pudimos agregar a la persona.") };
    }

    // 3. No existe: se invita por correo con la llave de servidor.
    const origen = await origenDeLaApp();
    const admin = createAdminClient();
    const { error: errorInvitacion } = await admin.auth.admin.inviteUserByEmail(correo, {
      data: { nombre },
      redirectTo: origen ? `${origen}/auth/confirm` : undefined,
    });
    // Si justo ya existía (otra pestaña, carrera), seguimos igual sin revelarlo.
    if (errorInvitacion && !/already|registered|exists/i.test(errorInvitacion.message)) {
      if (/rate limit|too many/i.test(errorInvitacion.message)) {
        return {
          ok: false,
          error: "Se enviaron demasiados correos en poco tiempo. Espera unos minutos e inténtalo de nuevo.",
        };
      }
      return { ok: false, error: "No pudimos enviar la invitación. Inténtalo de nuevo." };
    }

    // 4. Ya hay cuenta: se crea la membresía con el cliente del usuario.
    const segundo = await supabase.rpc("agregar_miembro", {
      p_condominio: condominioId,
      p_correo: correo,
      p_rol: rol,
    });
    if (segundo.error) {
      return { ok: false, error: mensajeMembresia(segundo.error, "No pudimos agregar a la persona.") };
    }
    refrescar(condominioId);
    return { ok: true };
  } catch (e) {
    if (e instanceof Error && /SERVICE_ROLE/.test(e.message)) {
      return { ok: false, error: "La app todavía no puede enviar invitaciones. Avisa al soporte técnico." };
    }
    return { ok: false, error: MENSAJE_SIN_SENAL };
  }
}

export async function cambiarRolMiembro(
  condominioId: string,
  membresiaId: string,
  rol: Rol,
): Promise<Resultado> {
  const permiso = await permisoAccion(condominioId, SOLO_ADMIN);
  if (!permiso.ok) return permiso;
  if (!esquemaId.safeParse(membresiaId).success) return { ok: false, error: "No encontramos a esa persona." };
  const validado = esquemaRol.safeParse(rol);
  if (!validado.success) return { ok: false, error: "Elige un rol válido." };

  try {
    if (await esMembresiaPropia(condominioId, membresiaId, permiso.usuarioId)) {
      return { ok: false, error: MENSAJE_PROPIO };
    }
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("membresias")
      .update({ rol: validado.data })
      .eq("id", membresiaId)
      .eq("condominio_id", condominioId)
      .select("id")
      .maybeSingle();
    if (error) return { ok: false, error: mensajeMembresia(error, "No pudimos cambiar el rol.") };
    if (!data) return { ok: false, error: "No encontramos a esa persona." };
    refrescar(condominioId);
    return { ok: true };
  } catch {
    return { ok: false, error: MENSAJE_SIN_SENAL };
  }
}

export async function cambiarActivoMiembro(
  condominioId: string,
  membresiaId: string,
  activo: boolean,
): Promise<Resultado> {
  const permiso = await permisoAccion(condominioId, SOLO_ADMIN);
  if (!permiso.ok) return permiso;
  if (!esquemaId.safeParse(membresiaId).success) return { ok: false, error: "No encontramos a esa persona." };
  if (typeof activo !== "boolean") return { ok: false, error: "Cambio no válido." };

  try {
    if (await esMembresiaPropia(condominioId, membresiaId, permiso.usuarioId)) {
      return { ok: false, error: MENSAJE_PROPIO };
    }
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("membresias")
      .update({ activo })
      .eq("id", membresiaId)
      .eq("condominio_id", condominioId)
      .select("id")
      .maybeSingle();
    if (error) return { ok: false, error: mensajeMembresia(error, "No pudimos hacer el cambio.") };
    if (!data) return { ok: false, error: "No encontramos a esa persona." };
    refrescar(condominioId);
    return { ok: true };
  } catch {
    return { ok: false, error: MENSAJE_SIN_SENAL };
  }
}
