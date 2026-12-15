import { randomBytes } from "node:crypto";
import { conPermiso, json, bitacora } from "@/lib/api";
import { supabaseAdmin } from "@/lib/supabase/admin";

// Crea (o cambia) la llave con la que un sistema externo reporta resultados de este proyecto.
export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  return conPermiso("registrarResultados", async (u) => {
    const { id } = await ctx.params;
    const token = `gsp_${randomBytes(20).toString("hex")}`;
    await supabaseAdmin().from("proyecto").update({ token_resultados: token }).eq("id", id);
    await bitacora(id, "resultados", `${u.nombre} generó una llave nueva para reportar resultados por API. La anterior deja de funcionar.`, u.id);
    return json({ ok: true, token });
  });
}
