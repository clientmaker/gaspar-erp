import { resolverProveedor } from "@/lib/terceros";
import { conPermiso, error, json } from "@/lib/api";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { leerCotizacion } from "@/lib/ia/cotizacion";

export const maxDuration = 60;
const MAX_MB = 15;

// Sube la cotización de un proveedor y la IA propone cómo repartirla entre las partidas.
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return conPermiso("editarPresupuesto", async (u) => {
    const { id } = await ctx.params;
    const f = await req.formData();
    const archivo = f.get("archivo");
    if (!(archivo instanceof File) || archivo.size === 0) return error("Adjunta la cotización en PDF o como foto.");
    if (!(archivo.type.startsWith("image/") || archivo.type === "application/pdf")) return error("La cotización debe ser un PDF o una foto.");
    if (archivo.size > MAX_MB * 1024 * 1024) return error(`La cotización pesa más de ${MAX_MB} MB. Comprime el PDF e intenta de nuevo.`);

    const sb = supabaseAdmin();
    const { data: p } = await sb.from("proyecto").select("estado").eq("id", id).maybeSingle();
    if (!p) return error("No encontramos el proyecto. Recarga la página.", 404);
    if (["cerrado", "perdido", "borrador"].includes(p.estado)) return error("Las cotizaciones se adjuntan a propuestas y proyectos en producción.", 409);
    const { data: partidas } = await sb.from("partida").select("id, seccion, concepto, descripcion").eq("proyecto_id", id).order("orden");

    const datos = Buffer.from(await archivo.arrayBuffer());
    const ruta = `${id}/cotizaciones/${Date.now()}-${archivo.name.replace(/[^\w.-]+/g, "_")}`;
    const { error: e } = await sb.storage.from("propuestas").upload(ruta, datos, { contentType: archivo.type });
    if (e) return error("No pudimos guardar la cotización. Intenta de nuevo en un momento.", 500);

    const lectura = await leerCotizacion({ nombre: archivo.name, tipo: archivo.type, datos }, partidas ?? [], id);
    const prov = await resolverProveedor({ nit: lectura.nit, nombre: lectura.proveedor });
    const { data: c, error: e2 } = await sb.from("cotizacion").insert({
      proyecto_id: id, proveedor_id: prov?.id ?? null, proveedor: prov?.razon_social ?? lectura.proveedor, nit: lectura.nit ?? prov?.nit ?? null, documento: lectura.documento,
      fecha: /^\d{4}-\d{2}-\d{2}$/.test(lectura.fecha ?? "") ? lectura.fecha : null,
      total: lectura.total, archivo_path: ruta, lectura_ia: lectura, creado_por: u.id,
    }).select("id").single();
    if (e2 || !c) return error("No pudimos guardar la cotización. Intenta de nuevo en un momento.", 500);
    return json({ id: c.id, ...lectura });
  });
}
