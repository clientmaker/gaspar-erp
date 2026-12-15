import { bitacora, confirmar, conPermiso, error, json, leerJson } from "@/lib/api";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { puede } from "@/lib/supabase/server";
import { resumen } from "@/lib/presupuesto";
import { facturasCliente, TIPOS_FACTURA } from "@/lib/facturas";
import { ingresos } from "@/lib/ingresos";
import { cop, hoyBogota } from "@/lib/formato";

const fechaValida = (s: unknown) => (typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null);

// Solicita una factura o un anticipo al cliente. Si quien la pide factura, puede dejarla emitida de una vez.
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return conPermiso("solicitarFactura", async (u) => {
    const { id } = await ctx.params;
    const b = await leerJson<{ tipo?: string; concepto?: string; valor?: number; vence?: string; notas?: string; numero?: string; fecha?: string; aceptar_exceso?: boolean }>(req);
    const tipo = (b.tipo && b.tipo in TIPOS_FACTURA ? b.tipo : "factura") as keyof typeof TIPOS_FACTURA;
    const valor = Math.round(Number(b.valor) * 100) / 100;
    if (!b.concepto?.trim()) return error("Escribe el concepto que va en la factura.");
    if (!(valor > 0)) return error("Escribe el valor sin IVA.");
    const sb = supabaseAdmin();
    const { data: p } = await sb.from("proyecto").select("estado, nombre, gestion_pct, iva_pct").eq("id", id).maybeSingle();
    if (!p) return error("No encontramos el proyecto. Recarga la página.", 404);
    if (["borrador", "perdido"].includes(p.estado)) return error("Solo se factura un proyecto aprobado.", 409);

    if (tipo !== "nota_credito" && !b.aceptar_exceso) {
      const [{ data: partidas }, facturas] = await Promise.all([
        sb.from("partida").select("cantidad, dias, valor_unitario, costo_unitario").eq("proyecto_id", id),
        facturasCliente({ proyectoId: id }),
      ]);
      const venta = resumen((partidas ?? []).map((x) => ({ ...x, cantidad: +x.cantidad, dias: +x.dias, valor_unitario: +x.valor_unitario, costo_unitario: +x.costo_unitario })), [], +p.gestion_pct, +p.iva_pct).subtotalSinIva;
      const i = ingresos(venta, facturas, hoyBogota());
      const libre = venta - i.facturado - i.solicitado;
      if (valor > libre + 1) {
        return confirmar(`Con esta factura se pasaría del valor vendido: quedan ${cop(Math.max(0, libre))} por facturar de ${cop(venta)}.`, "aceptar_exceso", "¿Solicitarla de todos modos?");
      }
    }

    const emitir = puede(u, "facturarCliente") && !!b.numero?.trim();
    const { error: e } = await sb.from("factura_cliente").insert({
      proyecto_id: id, tipo, concepto: b.concepto.trim(), valor, iva_pct: +p.iva_pct,
      vence: fechaValida(b.vence), notas: b.notas?.trim() || null, solicitada_por: u.id,
      ...(emitir ? { estado: "emitida", numero: b.numero!.trim(), fecha: fechaValida(b.fecha) ?? hoyBogota(), emitida_por: u.id, emitida_en: new Date().toISOString() } : {}),
    });
    if (e) return error("No pudimos guardar la solicitud. Intenta de nuevo.", 500);
    await bitacora(id, "factura", `${u.nombre} ${emitir ? "registró" : "solicitó"} ${TIPOS_FACTURA[tipo].toLowerCase()} por ${cop(valor)} sin IVA: ${b.concepto.trim()}.`, u.id);
    return json({ ok: true });
  });
}
