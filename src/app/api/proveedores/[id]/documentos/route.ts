import { conPermiso, error, json } from "@/lib/api";
import { guardarDocumento, TIPOS_DOCUMENTO } from "@/lib/terceros";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return conPermiso("gestionarProveedores", async (u) => {
    const { id } = await ctx.params;
    const f = await req.formData();
    const a = f.get("archivo");
    const tipo = String(f.get("tipo") ?? "otro");
    if (!(a instanceof File) || a.size === 0) return error("Adjunta el documento.");
    if (a.size > 15 * 1024 * 1024) return error("El documento pesa más de 15 MB.");
    await guardarDocumento({ proveedorId: id, tipo: tipo in TIPOS_DOCUMENTO ? tipo : "otro", archivo: a, vence: String(f.get("vence") ?? "") || null, usuarioId: u.id });
    return json({ ok: true });
  });
}
