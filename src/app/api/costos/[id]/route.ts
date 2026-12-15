import { conPermiso, error, json, leerJson, bitacora } from "@/lib/api";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { cop } from "@/lib/formato";

// Revisión del controller: aprobar o rechazar, y completar partida, categoría o NIT.
export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return conPermiso("revisarCostos", async (u) => {
    const { id } = await ctx.params;
    const b = await leerJson<{ estado?: string; motivo?: string; partida_id?: string | null; categoria_id?: number | null; nit?: string; proveedor?: string }>(req);
    const sb = supabaseAdmin();
    const { data: c } = await sb.from("costo").select("proyecto_id, concepto, valor, estado, exportacion_id").eq("id", id).maybeSingle();
    if (!c) return error("No encontramos ese costo. Recarga la página.", 404);
    if (c.exportacion_id) return error("Este costo ya se exportó a contabilidad y quedó fijo.", 409);
    const cambios: Record<string, unknown> = {};
    if ("partida_id" in b) cambios.partida_id = b.partida_id || null;
    if ("categoria_id" in b) cambios.categoria_id = b.categoria_id || null;
    if (typeof b.nit === "string") cambios.nit = b.nit.trim() || null;
    if (typeof b.proveedor === "string") cambios.proveedor = b.proveedor.trim() || null;
    if (b.estado === "aprobado" || b.estado === "rechazado") {
      if (b.estado === "rechazado" && !b.motivo?.trim()) return error("Escribe el motivo del rechazo.");
      Object.assign(cambios, { estado: b.estado, motivo_rechazo: b.estado === "rechazado" ? b.motivo!.trim() : null, revisado_por: u.id, revisado_en: new Date().toISOString() });
    }
    await sb.from("costo").update(cambios).eq("id", id);
    if (cambios.estado) await bitacora(c.proyecto_id, "costo", `${b.estado === "aprobado" ? "Aprobado" : "Rechazado"}: ${c.concepto} por ${cop(+c.valor)}.`, u.id);
    return json({ ok: true });
  });
}
