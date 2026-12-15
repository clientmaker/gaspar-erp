import { conPermiso, error, json, bitacora } from "@/lib/api";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { generarBorradores } from "@/lib/ordenes";

// Arma o actualiza los borradores de órdenes de compra del proyecto desde su presupuesto.
export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  return conPermiso("aprobarProyecto", async (u) => {
    const { id } = await ctx.params;
    const { data: p } = await supabaseAdmin().from("proyecto").select("estado").eq("id", id).maybeSingle();
    if (!p) return error("No encontramos el proyecto. Recarga la página.", 404);
    if (!["aprobado", "ejecutado"].includes(p.estado)) return error("Las órdenes de compra se arman cuando el proyecto está en producción.", 409);
    const r = await generarBorradores(id, u.id);
    await bitacora(id, "nota", `Órdenes de compra en borrador: ${r.creadas}.`, u.id);
    return json({ ok: true, ...r });
  });
}
