import { conPermiso, error, json, leerJson } from "@/lib/api";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { camposProveedor } from "@/lib/terceros-api";

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return conPermiso("gestionarProveedores", async () => {
    const { id } = await ctx.params;
    const c = camposProveedor(await leerJson(req));
    if ("razon_social" in c && !c.razon_social) return error("La razón social no puede quedar vacía.");
    const { error: e } = await supabaseAdmin().from("proveedor").update({ ...c, actualizado_en: new Date().toISOString() }).eq("id", id);
    if (e) return error(e.code === "23505" ? "Ya existe otro proveedor con ese NIT." : "No pudimos guardar. Intenta de nuevo.", e.code === "23505" ? 409 : 500);
    return json({ ok: true });
  });
}
