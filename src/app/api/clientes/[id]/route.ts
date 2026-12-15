import { conPermiso, error, json, leerJson } from "@/lib/api";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { camposCliente } from "@/lib/terceros-api";

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return conPermiso("gestionarClientes", async () => {
    const { id } = await ctx.params;
    const c = camposCliente(await leerJson(req));
    if ("nombre" in c && !c.nombre) return error("El nombre del cliente no puede quedar vacío.");
    const { error: e } = await supabaseAdmin().from("cliente").update({ ...c, actualizado_en: new Date().toISOString() }).eq("id", id);
    if (e) return error(e.code === "23505" ? "Ya existe otro cliente con ese nombre." : "No pudimos guardar. Intenta de nuevo.", e.code === "23505" ? 409 : 500);
    return json({ ok: true });
  });
}
