import { conPermiso, error, json, bitacora } from "@/lib/api";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { faltantes, type Ficha } from "@/lib/ficha";

// Con la ficha completa, el proyecto queda como propuesta presentada y su presupuesto inicial.
export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  return conPermiso("crearPropuesta", async (u) => {
    const { id } = await ctx.params;
    const sb = supabaseAdmin();
    const { data: p } = await sb.from("proyecto").select("ficha, estado").eq("id", id).maybeSingle();
    if (!p || p.estado !== "borrador") return error("Este proyecto ya se creó. Recarga la página para verlo.", 409);
    const f = p.ficha as Ficha;
    const pendientes = faltantes(f);
    if (pendientes.length) return error(`Para crear el proyecto falta: ${pendientes.map((c) => c.etiqueta.toLowerCase()).join(", ")}.`);

    const { data: cliente } = await sb
      .from("cliente")
      .upsert({ nombre: f.cliente!.trim(), nit: f.nit_cliente, tipo: f.tipo_cliente }, { onConflict: "nombre" })
      .select("id")
      .single();

    await sb.from("proyecto").update({
      nombre: f.nombre_proyecto,
      cliente_id: cliente?.id ?? null,
      ciudad: f.ciudad,
      lugar: f.lugar,
      fecha_inicio: f.fecha_inicio,
      fecha_fin: f.fecha_fin,
      contacto_cliente: f.contacto_cliente,
      condiciones_pago: f.condiciones_pago,
      anticipo_pct: f.anticipo_pct,
      valor_propuesta: f.valor_sin_iva,
      notas: [f.entregables && `Entregables: ${f.entregables}`, f.observaciones].filter(Boolean).join("\n") || null,
      estado: "propuesta",
      actualizado_en: new Date().toISOString(),
    }).eq("id", id);

    const { count } = await sb.from("partida").select("id", { count: "exact", head: true }).eq("proyecto_id", id);
    if (!count && f.partidas.length) {
      await sb.from("partida").insert(f.partidas.map((x, i) => ({
        proyecto_id: id, seccion: x.seccion || "GENERAL", concepto: x.concepto, descripcion: x.descripcion,
        cantidad: x.cantidad ?? 1, dias: x.dias ?? 1, valor_unitario: x.valor_unitario || 0,
        costo_unitario: x.costo_unitario || 0, proveedor: x.proveedor?.trim() || null,
        fuente_costo: (x.costo_unitario ?? 0) > 0 ? "estimado" : null, orden: i,
      })));
    }
    await bitacora(id, "estado", "Ficha completa. La propuesta queda lista para que el socio líder la apruebe antes de enviarla al cliente.", u.id);
    return json({ ok: true });
  });
}
