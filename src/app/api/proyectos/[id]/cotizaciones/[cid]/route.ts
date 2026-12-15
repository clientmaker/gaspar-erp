import { conPermiso, error, json, leerJson, bitacora } from "@/lib/api";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { configSistema, tolerancia } from "@/lib/config";
import { evaluarSobrecosto } from "@/lib/presupuesto";
import { cop, pct } from "@/lib/formato";

// Aplica una cotización al presupuesto: cada partida elegida toma el valor cotizado como costo.
export async function POST(req: Request, ctx: { params: Promise<{ id: string; cid: string }> }) {
  return conPermiso("editarPresupuesto", async (u) => {
    const { id, cid } = await ctx.params;
    const { asignaciones } = await leerJson<{ asignaciones?: { partida_id: string; valor_total: number }[] }>(req);
    if (!Array.isArray(asignaciones) || !asignaciones.length) return error("Elige al menos una partida para la cotización.");
    const sb = supabaseAdmin();
    const { data: c } = await sb.from("cotizacion").select("proveedor, documento").eq("id", cid).eq("proyecto_id", id).maybeSingle();
    if (!c) return error("No encontramos la cotización. Súbela de nuevo.", 404);

    // Varios ítems pueden ir a la misma partida: se suman.
    const porPartida = new Map<string, number>();
    for (const a of asignaciones) if (a.partida_id && Number(a.valor_total) > 0) porPartida.set(a.partida_id, (porPartida.get(a.partida_id) ?? 0) + Number(a.valor_total));
    const { data: ps } = await sb.from("partida").select("id, concepto, cantidad, dias, tope_costo").eq("proyecto_id", id).in("id", [...porPartida.keys()]);
    if (!ps?.length) return error("Las partidas elegidas ya no están en el presupuesto. Recarga la página.");

    const cfg = await configSistema();
    const alertas: string[] = [];
    for (const p of ps) {
      const total = porPartida.get(p.id)!;
      const unidades = (+p.cantidad || 1) * (+p.dias || 1);
      await sb.from("partida").update({
        costo_unitario: Math.round((total / unidades) * 100) / 100,
        proveedor: c.proveedor,
        fuente_costo: "cotizado",
        cotizacion_id: cid,
      }).eq("id", p.id);
      if (p.tope_costo !== null) {
        const r = evaluarSobrecosto(+p.tope_costo, total, tolerancia(cfg));
        if (r.exceso > 0) alertas.push(`«${p.concepto}» cotizada en ${cop(total)} contra un tope de ${cop(r.tope)} (${pct(r.pct)} por encima)`);
      }
    }
    await bitacora(id, "nota", `Cotización de ${c.proveedor ?? "proveedor"}${c.documento ? ` (${c.documento})` : ""} aplicada a ${ps.length} ${ps.length === 1 ? "partida" : "partidas"}.`, u.id);
    if (alertas.length) await bitacora(id, "sobrecosto", `Cotización por encima del tope: ${alertas.join("; ")}.`, u.id);
    return json({ ok: true, alertas });
  });
}
