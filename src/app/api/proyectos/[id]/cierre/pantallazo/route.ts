import { conPermiso, error, json, bitacora } from "@/lib/api";
import { supabaseAdmin } from "@/lib/supabase/admin";

// Pantallazo del sistema contable con el resultado del proyecto, como pide el calendario de cierre de Gaspar.
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return conPermiso("aprobarProyecto", async (u) => {
    const { id } = await ctx.params;
    const sb = supabaseAdmin();
    const { data: p } = await sb.from("proyecto").select("estado").eq("id", id).maybeSingle();
    if (!p) return error("No encontramos el proyecto. Recarga la página.", 404);
    if (p.estado !== "ejecutado") return error("El pantallazo se adjunta mientras el proyecto está por cerrar.", 409);
    const f = await req.formData();
    const archivo = f.get("archivo");
    if (!(archivo instanceof File) || archivo.size === 0) return error("Elige la imagen o el PDF del pantallazo.");
    if (archivo.size > 10 * 1024 * 1024) return error("El archivo pesa más de 10 MB.");
    if (!/^(image\/|application\/pdf)/.test(archivo.type)) return error("El pantallazo debe ser una imagen o un PDF.");
    const ruta = `cierres/${id}/${Date.now()}-${archivo.name.replace(/[^\w.-]+/g, "_")}`;
    const { error: e } = await sb.storage.from("documentos").upload(ruta, Buffer.from(await archivo.arrayBuffer()), { contentType: archivo.type });
    if (e) return error("No pudimos guardar el archivo. Intenta de nuevo.", 500);
    await sb.from("cierre_proyecto").upsert({ proyecto_id: id, pantallazo_path: ruta, actualizado_en: new Date().toISOString() });
    await bitacora(id, "cierre", `${u.nombre} adjuntó el pantallazo del sistema contable para el cierre.`, u.id);
    return json({ ok: true });
  });
}
