import { NextResponse } from "next/server";
import { usuarioActual, puede } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { error } from "@/lib/api";

// Abre una propuesta o un soporte con una URL firmada de corta duración.
export async function GET(req: Request) {
  const u = await usuarioActual();
  if (!u) return error("Sesión no válida", 401);
  const url = new URL(req.url);
  const bucket = url.searchParams.get("bucket");
  const ruta = url.searchParams.get("ruta") ?? "";
  if (bucket !== "propuestas" && bucket !== "soportes") return error("Archivo no válido.");
  const sb = supabaseAdmin();
  if (bucket === "soportes" && !puede(u, "revisarCostos") && !puede(u, "exportarSiigo")) {
    const { data } = await sb.from("costo").select("registrado_por").eq("soporte_path", ruta).maybeSingle();
    if (data?.registrado_por !== u.id) return error("No tienes acceso a este soporte.", 403);
  }
  const { data } = await sb.storage.from(bucket).createSignedUrl(ruta, 120);
  if (!data?.signedUrl) return error("Archivo no encontrado.", 404);
  return NextResponse.redirect(data.signedUrl);
}
