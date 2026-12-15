import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { bitacora } from "@/lib/api";

// Respuesta pública de la encuesta: no pide cuenta; el token identifica la encuesta.
export async function POST(req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const b = (await req.json().catch(() => ({}))) as { nota?: number; calidad?: number; servicio?: number; comentario?: string };
  const nota = Number(b.nota);
  if (!(Number.isInteger(nota) && nota >= 0 && nota <= 10)) return NextResponse.json({ error: "Elige un número del 0 al 10." }, { status: 400 });
  const cinco = (x: unknown) => (Number.isInteger(Number(x)) && Number(x) >= 1 && Number(x) <= 5 ? Number(x) : null);
  const sb = supabaseAdmin();
  const { data: e } = await sb.from("encuesta").select("id, proyecto_id, respondida_en").eq("token", token).maybeSingle();
  if (!e) return NextResponse.json({ error: "Este enlace no es válido." }, { status: 404 });
  if (e.respondida_en) return NextResponse.json({ error: "Esta encuesta ya fue respondida. ¡Gracias!" }, { status: 409 });
  await sb.from("encuesta").update({
    nota, calidad: cinco(b.calidad), servicio: cinco(b.servicio),
    comentario: typeof b.comentario === "string" ? b.comentario.trim().slice(0, 2000) || null : null,
    respondida_en: new Date().toISOString(),
  }).eq("id", e.id);
  await bitacora(e.proyecto_id, "encuesta", `El cliente respondió la encuesta: ${nota} de 10.`, null);
  return NextResponse.json({ ok: true });
}
