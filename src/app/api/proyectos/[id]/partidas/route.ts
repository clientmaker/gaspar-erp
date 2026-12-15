import { buscadorProveedores } from "@/lib/terceros";
import { conPermiso, error, json, leerJson, bitacora } from "@/lib/api";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { totalCosto } from "@/lib/presupuesto";

type PartidaEntrada = {
  id?: string;
  seccion?: string; concepto?: string; descripcion?: string | null;
  cantidad?: number; dias?: number; valor_unitario?: number; costo_unitario?: number;
  proveedor?: string | null; categoria_id?: number | null;
  fuente_costo?: "estimado" | "cotizado" | null; cotizacion_id?: string | null;
};

const num = (v: unknown, def = 0) => (Number.isFinite(Number(v)) ? Number(v) : def);

// Guarda el presupuesto completo: actualiza, agrega y borra partidas. Los costos reales ligados a una partida borrada quedan sin partida.
export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return conPermiso("editarPresupuesto", async (u) => {
    const { id } = await ctx.params;
    const { partidas, gestion_pct } = await leerJson<{ partidas?: PartidaEntrada[]; gestion_pct?: number }>(req);
    if (!Array.isArray(partidas)) return error("No llegaron las partidas del presupuesto. Recarga la página e intenta de nuevo.");
    const sb = supabaseAdmin();
    const { data: p } = await sb.from("proyecto").select("estado").eq("id", id).maybeSingle();
    if (!p) return error("No encontramos el proyecto. Recarga la página.", 404);
    if (p.estado === "cerrado" || p.estado === "perdido") return error("El proyecto está cerrado y su presupuesto quedó fijo.", 409);

    const proveedorDe = await buscadorProveedores();
    const filas = partidas
      .filter((x) => (x.concepto ?? "").trim())
      .map((x, i) => ({
        ...(x.id ? { id: x.id } : {}),
        proyecto_id: id,
        seccion: (x.seccion ?? "").trim().toUpperCase() || "GENERAL",
        concepto: x.concepto!.trim().slice(0, 200),
        descripcion: x.descripcion?.trim() || null,
        cantidad: num(x.cantidad, 1),
        dias: num(x.dias, 1),
        valor_unitario: num(x.valor_unitario),
        costo_unitario: num(x.costo_unitario),
        proveedor: x.proveedor?.trim() || null,
        proveedor_id: proveedorDe(x.proveedor),
        categoria_id: x.categoria_id || null,
        // Un costo puesto a mano sin fuente cuenta como estimado; el tope fijado al aprobar no se toca aquí.
        fuente_costo: num(x.costo_unitario) > 0 ? (x.fuente_costo === "cotizado" ? "cotizado" : "estimado") : null,
        cotizacion_id: x.fuente_costo === "cotizado" ? x.cotizacion_id || null : null,
        orden: i,
      }));

    const { data: actuales } = await sb.from("partida").select("id").eq("proyecto_id", id);
    const conservar = new Set(filas.filter((f) => "id" in f).map((f) => (f as { id: string }).id));
    const borrar = (actuales ?? []).map((a) => a.id).filter((x) => !conservar.has(x));
    if (borrar.length) await sb.from("partida").delete().in("id", borrar);
    const existentes = filas.filter((f) => "id" in f);
    const nuevas = filas.filter((f) => !("id" in f));
    if (existentes.length) {
      const { error: e } = await sb.from("partida").upsert(existentes);
      if (e) return error("No pudimos guardar el presupuesto. Tus cambios siguen en pantalla; intenta de nuevo.", 500);
    }
    // Una partida nueva en un proyecto ya en producción entra con su costo como tope.
    const enProduccion = p.estado === "aprobado" || p.estado === "ejecutado";
    if (nuevas.length) {
      const { error: e } = await sb.from("partida").insert(nuevas.map((f) => (enProduccion ? { ...f, tope_costo: totalCosto(f) } : f)));
      if (e) return error("No pudimos guardar el presupuesto. Tus cambios siguen en pantalla; intenta de nuevo.", 500);
    }
    const cambios: Record<string, unknown> = { actualizado_en: new Date().toISOString() };
    if (gestion_pct !== undefined && Number.isFinite(Number(gestion_pct))) cambios.gestion_pct = Number(gestion_pct);
    await sb.from("proyecto").update(cambios).eq("id", id);
    await bitacora(id, "nota", `Presupuesto actualizado (${filas.length} partidas).${enProduccion && nuevas.length ? ` ${nuevas.length === 1 ? "Entró una partida nueva" : `Entraron ${nuevas.length} partidas nuevas`} con su costo como tope.` : ""}`, u.id);
    return json({ ok: true });
  });
}
