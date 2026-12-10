import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseConfigurado } from "@/lib/supabase/config";

// Enlace de los correos de Supabase (invitación y "olvidé mi contraseña").
// Guía oficial de @supabase/ssr: el correo trae token_hash + type, y aquí se
// cambia por una sesión (cookies). También acepta ?code= (flujo PKCE).
// Si sale bien, la persona crea su contraseña; si no, vuelve al inicio de sesión.

const TIPOS_PERMITIDOS: EmailOtpType[] = ["invite", "recovery", "magiclink", "signup", "email"];

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const tipo = searchParams.get("type") as EmailOtpType | null;
  const codigo = searchParams.get("code");

  const destino = request.nextUrl.clone();
  destino.search = "";

  if (supabaseConfigurado()) {
    try {
      const supabase = await createClient();
      let ok = false;

      if (tokenHash && tipo && TIPOS_PERMITIDOS.includes(tipo)) {
        const { error } = await supabase.auth.verifyOtp({ type: tipo, token_hash: tokenHash });
        ok = !error;
      } else if (codigo) {
        const { error } = await supabase.auth.exchangeCodeForSession(codigo);
        ok = !error;
      }

      if (ok) {
        destino.pathname = "/crear-contrasena";
        return NextResponse.redirect(destino);
      }
    } catch {
      // Cae al aviso de enlace inválido.
    }
  }

  destino.pathname = "/iniciar-sesion";
  destino.searchParams.set("error", "enlace");
  return NextResponse.redirect(destino);
}
