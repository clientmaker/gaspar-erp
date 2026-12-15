import { conPermiso, error, json, leerJson, bitacora } from "@/lib/api";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { pct } from "@/lib/formato";

// Comisión por referencia de cliente: si aplica, el % y qué partidas no entran en la base.
export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return conPermiso("aprobarProyecto", async (u) => {
    const { id } = await ctx.params;
    const b = await leerJson<{ activa?: boolean; pct?: number | string; excluidas?: string[] }>(req);
    const sb = supabaseAdmin();
    const { data: p } = await sb.from("proyecto").select("estado, comision_referido, comision_pct").eq("id", id).maybeSingle();
    if (!p) return error("No encontramos el proyecto. Recarga la página.", 404);
    if (p.estado === "cerrado") return error("El proyecto está cerrado. Reábrelo para cambiar la comisión.", 409);
    const activa = !!b.activa;
    const porc = Number(String(b.pct ?? "").replace(",", ".")) / 100;
    if (activa && !(porc > 0 && porc < 1)) return error("El porcentaje de la comisión debe estar entre 0,1 % y 99 %.");
    await sb.from("proyecto").update({ comision_referido: activa, ...(activa ? { comision_pct: porc } : {}), actualizado_en: new Date().toISOString() }).eq("id", id);
    if (Array.isArray(b.excluidas)) {
      const ids = b.excluidas.filter((x) => typeof x === "string");
      await sb.from("partida").update({ excluir_comision: false }).eq("proyecto_id", id);
      if (ids.length) await sb.from("partida").update({ excluir_comision: true }).eq("proyecto_id", id).in("id", ids);
    }
    if (activa !== p.comision_referido || (activa && Math.abs(porc - +p.comision_pct) > 1e-9)) {
      await bitacora(id, "nota", activa ? `Comisión por referencia de cliente: ${pct(porc)} del ingreso neto.` : "El proyecto no lleva comisión por referencia de cliente.", u.id);
    }
    return json({ ok: true });
  });
}
