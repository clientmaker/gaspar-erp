import { conPermiso, error, json, leerJson, bitacora, confirmar } from "@/lib/api";
import { revisarTope } from "@/lib/sobrecosto";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { cop } from "@/lib/formato";
import { decideComoSocio, quienDecide, socioDeProyecto } from "@/lib/socio";

// Revisión del controller: aprobar o rechazar, y completar partida, categoría o NIT.
export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return conPermiso("revisarCostos", async (u) => {
    const { id } = await ctx.params;
    const b = await leerJson<{ estado?: string; motivo?: string; partida_id?: string | null; categoria_id?: number | null; nit?: string; proveedor?: string; aceptar_sobrecosto?: boolean }>(req);
    const sb = supabaseAdmin();
    const { data: c } = await sb.from("costo").select("proyecto_id, partida_id, concepto, valor, estado, exportacion_id").eq("id", id).maybeSingle();
    if (!c) return error("No encontramos ese costo. Recarga la página.", 404);
    if (c.exportacion_id) return error("Este costo ya se exportó a contabilidad y quedó fijo.", 409);
    const cambios: Record<string, unknown> = {};
    let sobre: Awaited<ReturnType<typeof revisarTope>> = null;
    if ("partida_id" in b) cambios.partida_id = b.partida_id || null;
    if ("categoria_id" in b) cambios.categoria_id = b.categoria_id || null;
    if (typeof b.nit === "string") cambios.nit = b.nit.trim() || null;
    if (typeof b.proveedor === "string") cambios.proveedor = b.proveedor.trim() || null;
    if (b.estado === "aprobado" || b.estado === "rechazado") {
      if (b.estado === "rechazado" && !b.motivo?.trim()) return error("Escribe el motivo del rechazo.");
      if (b.estado === "aprobado") {
        const partida = "partida_id" in b ? (b.partida_id || null) : c.partida_id;
        sobre = await revisarTope(c.proyecto_id, partida, +c.valor, id);
        if (sobre?.requiereAprobacion) {
          const socio = await socioDeProyecto(c.proyecto_id);
          if (!decideComoSocio(u, socio)) return error(`${sobre.mensaje} Este sobrecosto lo aprueba ${quienDecide(socio)}. El costo sigue por revisar.`, 403);
        }
        if (sobre?.requiereAprobacion && !b.aceptar_sobrecosto) return confirmar(sobre.mensaje, "aceptar_sobrecosto", "¿Apruebas el sobrecosto? Quedará en la bitácora con tu nombre.");
      }
      Object.assign(cambios, { estado: b.estado, motivo_rechazo: b.estado === "rechazado" ? b.motivo!.trim() : null, revisado_por: u.id, revisado_en: new Date().toISOString() });
    }
    await sb.from("costo").update(cambios).eq("id", id);
    if (cambios.estado) await bitacora(c.proyecto_id, "costo", `${b.estado === "aprobado" ? "Aprobado" : "Rechazado"}: ${c.concepto} por ${cop(+c.valor)}.`, u.id);
    if (sobre) await bitacora(c.proyecto_id, "sobrecosto", `${sobre.requiereAprobacion ? `${u.nombre} aprobó un sobrecosto` : "Sobrecosto dentro de la tolerancia"} en ${sobre.sobre}: ${sobre.mensaje.replace(/^Con este gasto, /, "")}`, u.id);
    return json({ ok: true });
  });
}
