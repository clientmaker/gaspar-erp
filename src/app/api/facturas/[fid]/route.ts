import { bitacora, conPermiso, error, json, leerJson } from "@/lib/api";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { TIPOS_FACTURA } from "@/lib/facturas";
import { hoyBogota } from "@/lib/formato";

const fechaValida = (s: unknown) => (typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null);

// Contabilidad emite la factura en Siigo y registra aquí su número, o la anula.
export async function PATCH(req: Request, ctx: { params: Promise<{ fid: string }> }) {
  return conPermiso("facturarCliente", async (u) => {
    const { fid } = await ctx.params;
    const b = await leerJson<{ accion?: string; numero?: string; fecha?: string; vence?: string }>(req);
    const sb = supabaseAdmin();
    const { data: f } = await sb.from("factura_cliente").select("id, proyecto_id, estado, tipo, numero").eq("id", fid).maybeSingle();
    if (!f) return error("No encontramos la factura. Recarga la página.", 404);
    const nombre = TIPOS_FACTURA[f.tipo as keyof typeof TIPOS_FACTURA].toLowerCase();
    if (b.accion === "emitir") {
      if (f.estado !== "solicitada") return error("Esta factura ya no está pendiente de emitir.", 409);
      if (!b.numero?.trim()) return error("Escribe el número de la factura.");
      await sb.from("factura_cliente").update({ estado: "emitida", numero: b.numero.trim(), fecha: fechaValida(b.fecha) ?? hoyBogota(), vence: fechaValida(b.vence), emitida_por: u.id, emitida_en: new Date().toISOString() }).eq("id", fid);
      await bitacora(f.proyecto_id, "factura", `${u.nombre} emitió la ${nombre} ${b.numero.trim()}.`, u.id);
      return json({ ok: true });
    }
    if (b.accion === "anular") {
      if (f.estado === "anulada") return error("Ya estaba anulada.", 409);
      await sb.from("factura_cliente").update({ estado: "anulada", anulada_en: new Date().toISOString() }).eq("id", fid);
      await bitacora(f.proyecto_id, "factura", `${u.nombre} anuló la ${nombre}${f.numero ? ` ${f.numero}` : " solicitada"}.`, u.id);
      return json({ ok: true });
    }
    if (b.accion === "vence") {
      await sb.from("factura_cliente").update({ vence: fechaValida(b.vence) }).eq("id", fid);
      return json({ ok: true });
    }
    return error("Acción no válida.");
  });
}
