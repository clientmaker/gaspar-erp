import { NextResponse } from "next/server";
import { supabaseSesion } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";

// Regreso del ingreso con Google: crea la sesión y deja entrar solo a usuarios activos del sistema.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const volver = (error?: string) => NextResponse.redirect(new URL(error ? `/ingresar?error=${error}` : "/panel", url.origin));
  const code = url.searchParams.get("code");
  if (!code) return volver("google");
  const sb = await supabaseSesion();
  const { data, error } = await sb.auth.exchangeCodeForSession(code);
  if (error || !data.user) return volver("google");
  const { data: u } = await supabaseAdmin().from("usuario").select("activo").eq("id", data.user.id).maybeSingle();
  if (!u?.activo) {
    await sb.auth.signOut();
    return volver("sin-acceso");
  }
  return volver();
}
