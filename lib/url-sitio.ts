/**
 * Dirección pública de la app para los enlaces de los correos (invitación,
 * "olvidé mi contraseña"). Sale SOLO de NEXT_PUBLIC_SITE_URL, nunca de los
 * encabezados Origin/Host de la petición (alguien podría falsearlos y hacer
 * que el enlace del correo apunte a otro sitio).
 *
 * - Sin diagonal final: "https://mi-app.vercel.app".
 * - Si falta: en desarrollo usa http://localhost:3000; en producción devuelve
 *   null y Supabase usa su "Site URL" configurada en el panel.
 */
export function urlSitio(): string | null {
  const valor = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (valor && /^https?:\/\/[^\s]+$/.test(valor)) return valor.replace(/\/+$/, "");
  if (process.env.NODE_ENV !== "production") return "http://localhost:3000";
  console.error("[url-sitio] Falta NEXT_PUBLIC_SITE_URL (o no es válida) en producción.");
  return null;
}
