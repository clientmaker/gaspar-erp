import { conPermiso, error, json, leerJson } from "@/lib/api";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { turnoEntrevista } from "@/lib/ia/propuesta";
import { faltantes, type Ficha } from "@/lib/ficha";

export const maxDuration = 60;

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return conPermiso("crearPropuesta", async () => {
    const { id } = await ctx.params;
    const { respuesta } = await leerJson<{ respuesta?: string }>(req);
    const texto = (respuesta ?? "").trim().slice(0, 2000);
    if (!texto) return error("Escribe tu respuesta.");
    const sb = supabaseAdmin();
    const { data: p } = await sb.from("proyecto").select("ficha, entrevista, estado").eq("id", id).maybeSingle();
    if (!p || p.estado !== "borrador") return error("La entrevista de este proyecto ya terminó. Recarga la página para ver el proyecto.", 409);
    const historial = [...(p.entrevista as { rol: "ia" | "comercial"; texto: string }[]), { rol: "comercial" as const, texto }];
    const turno = await turnoEntrevista(p.ficha as Ficha, historial, texto, id);
    const entrevista = [...historial, { rol: "ia" as const, texto: turno.mensaje }];
    await sb.from("proyecto").update({
      ficha: turno.ficha,
      entrevista,
      nombre: turno.ficha.nombre_proyecto || undefined,
      actualizado_en: new Date().toISOString(),
    }).eq("id", id);
    return json({ entrevista, ficha: turno.ficha, faltantes: faltantes(turno.ficha).map((c) => c.etiqueta) });
  });
}
