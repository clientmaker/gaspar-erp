import { bitacora, confirmar, conPermiso, error, json, leerJson } from "@/lib/api";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { cop, hoyBogota } from "@/lib/formato";

// Registra un pago del cliente contra una factura emitida.
export async function POST(req: Request, ctx: { params: Promise<{ fid: string }> }) {
  return conPermiso("facturarCliente", async (u) => {
    const { fid } = await ctx.params;
    const b = await leerJson<{ fecha?: string; valor?: number; retenciones?: number; referencia?: string; aceptar_exceso?: boolean }>(req);
    const valor = Math.round(Number(b.valor) * 100) / 100;
    const ret = Math.max(0, Math.round(Number(b.retenciones ?? 0) * 100) / 100);
    if (!(valor > 0)) return error("Escribe el valor recibido.");
    const sb = supabaseAdmin();
    const { data: f } = await sb.from("factura_cliente").select("id, proyecto_id, estado, numero, valor, iva_pct, pago_cliente(valor, retenciones)").eq("id", fid).maybeSingle();
    if (!f) return error("No encontramos la factura. Recarga la página.", 404);
    if (f.estado !== "emitida") return error("Los pagos se registran contra una factura emitida.", 409);
    const total = +f.valor * (1 + +f.iva_pct);
    const pagado = (f.pago_cliente as { valor: number; retenciones: number }[]).reduce((s, p) => s + +p.valor + +p.retenciones, 0);
    if (valor + ret > total - pagado + 1 && !b.aceptar_exceso) {
      return confirmar(`El pago supera el saldo de la factura (${cop(Math.max(0, total - pagado))}).`, "aceptar_exceso", "¿Registrarlo de todos modos?");
    }
    await sb.from("pago_cliente").insert({
      factura_id: fid, fecha: typeof b.fecha === "string" && /^\d{4}-\d{2}-\d{2}$/.test(b.fecha) ? b.fecha : hoyBogota(),
      valor, retenciones: ret, referencia: b.referencia?.trim() || null, registrado_por: u.id,
    });
    await bitacora(f.proyecto_id, "pago", `${u.nombre} registró un pago de ${cop(valor)}${ret ? ` y ${cop(ret)} en retenciones` : ""} a la factura ${f.numero}.`, u.id);
    return json({ ok: true });
  });
}
