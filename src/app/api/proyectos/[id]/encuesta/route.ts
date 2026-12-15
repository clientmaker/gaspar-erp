import { bitacora, conPermiso, error, json, leerJson } from "@/lib/api";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { enviarEncuesta, prepararEncuesta } from "@/lib/encuestas";

// Prepara, corrige el destinatario o envía la encuesta de satisfacción del proyecto.
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return conPermiso("aprobarProyecto", async (u) => {
    const { id } = await ctx.params;
    const b = await leerJson<{ nombre?: string; correo?: string; enviar?: boolean }>(req);
    const e = await prepararEncuesta(id, u.id);
    if (!e) return error("No encontramos el proyecto.", 404);
    const cambios: Record<string, unknown> = {};
    if (typeof b.nombre === "string") cambios.nombre = b.nombre.trim() || null;
    if (typeof b.correo === "string") {
      const c = b.correo.trim().toLowerCase();
      if (c && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c)) return error("Ese correo no parece válido.");
      cambios.correo = c || null;
    }
    if (Object.keys(cambios).length) await supabaseAdmin().from("encuesta").update(cambios).eq("id", e.id);
    if (b.enviar) {
      const r = await enviarEncuesta(e.id);
      if (!r.ok) return error(r.motivo ?? "No pudimos enviar la encuesta.", 409);
      await bitacora(id, "encuesta", `${u.nombre} envió la encuesta de satisfacción al cliente.`, u.id);
    }
    return json({ ok: true });
  });
}
