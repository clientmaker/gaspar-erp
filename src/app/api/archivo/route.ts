import { NextResponse } from "next/server";
import { usuarioActual, puede } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { error } from "@/lib/api";

// Abre una propuesta o un soporte con una URL firmada de corta duración.
export async function GET(req: Request) {
  const u = await usuarioActual();
  if (!u) return error("Tu sesión venció. Vuelve a ingresar para continuar.", 401);
  const url = new URL(req.url);
  const bucket = url.searchParams.get("bucket");
  const ruta = url.searchParams.get("ruta") ?? "";
  if (!["propuestas", "soportes", "terceros", "documentos"].includes(bucket ?? "")) return error("No encontramos ese archivo.");
  if (bucket === "terceros" && !puede(u, "verDocumentosTerceros")) return error("Los documentos de proveedores y clientes los ven el controller y contabilidad.", 403);
  if (bucket === "documentos" && !puede(u, "verPresupuesto")) return error("Tu rol no tiene acceso a este archivo.", 403);
  const sb = supabaseAdmin();
  if (bucket === "soportes" && !puede(u, "revisarCostos") && !puede(u, "exportarSiigo")) {
    const { data } = await sb.from("costo").select("registrado_por").eq("soporte_path", ruta).maybeSingle();
    if (data?.registrado_por !== u.id) return error("Este soporte solo lo ven quien lo subió y contabilidad.", 403);
  }
  const { data } = await sb.storage.from(bucket!).createSignedUrl(ruta, 120);
  if (!data?.signedUrl) return error("No encontramos ese archivo. Es posible que se haya borrado.", 404);
  return NextResponse.redirect(data.signedUrl);
}
