// Proxy (en Next 16 así se llama lo que antes era "middleware").
//
// Corre antes de cada pantalla y hace dos cosas:
// 1. Renueva la sesión de Supabase (las cookies) para que no se cierre sola.
// 2. Si no hay sesión, manda a /iniciar-sesion; si ya hay sesión y abre
//    /iniciar-sesion, lo manda al inicio.
//
// IMPORTANTE: esto es comodidad, no la cerradura. Cada pantalla y cada Server
// Action vuelve a comprobar sesión y rol en el servidor, y la base de datos
// aplica RLS. Si Supabase todavía no está configurado, el proxy no hace nada.
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { obtenerConfigSupabase } from "@/lib/supabase/config";

const RUTA_INICIAR_SESION = "/iniciar-sesion";

/**
 * Pantallas que se pueden abrir sin sesión. /auth/confirm recibe el enlace de
 * los correos (invitación y recuperación). /crear-contrasena NO está aquí:
 * exige sesión, pero a quien ya la tiene no se le manda al inicio.
 */
const RUTAS_PUBLICAS = [RUTA_INICIAR_SESION, "/olvide-contrasena", "/auth/confirm", "/sin-conexion"];

function esRutaPublica(pathname: string) {
  return RUTAS_PUBLICAS.some((ruta) => pathname === ruta || pathname.startsWith(`${ruta}/`));
}

export async function proxy(request: NextRequest) {
  const llaves = obtenerConfigSupabase();
  if (!llaves) {
    // Sin llaves: dejamos pasar y cada pantalla muestra
    // "La app todavía no está conectada a su base de datos".
    return NextResponse.next();
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(llaves.url, llaves.anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
        // Evita que un CDN guarde una respuesta con la sesión de otra persona.
        Object.entries(headers ?? {}).forEach(([clave, valor]) =>
          response.headers.set(clave, valor),
        );
      },
    },
  });

  // No pongas código entre createServerClient y getClaims: getClaims es lo que
  // renueva la sesión si ya venció el token.
  let haySesion = false;
  try {
    const { data } = await supabase.auth.getClaims();
    haySesion = Boolean(data?.claims?.sub);
  } catch {
    haySesion = false;
  }

  const { pathname } = request.nextUrl;
  const esLectura = request.method === "GET" || request.method === "HEAD";

  // Solo redirigimos navegaciones normales. Las Server Actions (POST) se
  // protegen solas en el servidor y responden con un mensaje en español.
  if (esLectura) {
    if (!haySesion && !esRutaPublica(pathname)) {
      return redirigirConCookies(request, RUTA_INICIAR_SESION, response);
    }
    if (haySesion && pathname === RUTA_INICIAR_SESION) {
      return redirigirConCookies(request, "/", response);
    }
  }

  return response;
}

/** Redirige conservando las cookies de sesión que Supabase acaba de escribir. */
function redirigirConCookies(request: NextRequest, destino: string, base: NextResponse) {
  const url = request.nextUrl.clone();
  url.pathname = destino;
  url.search = "";
  const redireccion = NextResponse.redirect(url);
  base.cookies.getAll().forEach((cookie) => redireccion.cookies.set(cookie));
  const cacheControl = base.headers.get("Cache-Control");
  if (cacheControl) redireccion.headers.set("Cache-Control", cacheControl);
  return redireccion;
}

export const config = {
  matcher: [
    // Todo menos archivos estáticos, el service worker, el manifest y los íconos.
    "/((?!_next/static|_next/image|favicon.ico|sw.js|swe-worker|manifest.webmanifest|icons/|apple-touch-icon|.*\\.(?:png|jpg|jpeg|svg|gif|webp|ico|js|txt|xml|webmanifest)$).*)",
  ],
};
