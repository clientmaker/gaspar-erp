import { conPermiso, error, json, leerJson, bitacora } from "@/lib/api";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { codigoOrden } from "@/lib/ordenes";
import { cop } from "@/lib/formato";

// Editar NIT y notas, emitir (con el número que le dio Siigo) o anular una orden de compra.
export async function PATCH(req: Request, ctx: { params: Promise<{ oid: string }> }) {
  return conPermiso("aprobarProyecto", async (u) => {
    const { oid } = await ctx.params;
    const b = await leerJson<{ accion?: "emitir" | "anular"; nit?: string; notas?: string; numero_siigo?: string }>(req);
    const sb = supabaseAdmin();
    const { data: o } = await sb.from("orden_compra").select("numero, proyecto_id, proveedor, nit, estado, orden_compra_item(valor_total)").eq("id", oid).maybeSingle();
    if (!o) return error("No encontramos la orden de compra. Recarga la página.", 404);
    const cambios: Record<string, unknown> = {};
    if (typeof b.nit === "string") cambios.nit = b.nit.trim() || null;
    if (typeof b.notas === "string") cambios.notas = b.notas.trim() || null;
    if (typeof b.numero_siigo === "string") cambios.numero_siigo = b.numero_siigo.trim() || null;
    const valor = (o.orden_compra_item as { valor_total: number }[]).reduce((s, i) => s + Number(i.valor_total), 0);
    const nombre = `${codigoOrden(o.numero)} a ${o.proveedor} por ${cop(valor)}`;

    if (b.accion === "emitir") {
      if (o.estado !== "borrador") return error("Esta orden ya se emitió o se anuló. Recarga la página.", 409);
      if (!(cambios.nit ?? o.nit)) return error("Falta el NIT del proveedor. Escríbelo antes de emitir la orden.");
      Object.assign(cambios, { estado: "emitida", emitida_por: u.id, emitida_en: new Date().toISOString() });
    }
    if (b.accion === "anular") {
      if (o.estado !== "emitida") return error("Solo se anulan órdenes emitidas. Un borrador se actualiza desde Órdenes de compra.", 409);
      Object.assign(cambios, { estado: "anulada", anulada_en: new Date().toISOString() });
    }
    if (o.estado !== "borrador" && !b.accion && ("nit" in cambios)) return error("La orden ya se emitió y su NIT quedó fijo.", 409);
    const { error: e } = await sb.from("orden_compra").update(cambios).eq("id", oid);
    if (e) return error("No pudimos guardar la orden. Intenta de nuevo en un momento.", 500);
    if (b.accion === "emitir") await bitacora(o.proyecto_id, "orden", `Emitida ${nombre}${cambios.numero_siigo ? ` (Siigo ${cambios.numero_siigo})` : ""}.`, u.id);
    if (b.accion === "anular") await bitacora(o.proyecto_id, "orden", `Anulada ${nombre}. Sus partidas quedan libres para una orden nueva.`, u.id);
    return json({ ok: true });
  });
}
