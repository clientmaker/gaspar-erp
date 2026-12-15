import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";

// API pública para sistemas externos: Authorization: Bearer <llave del proyecto>.
// Cuerpo: { "indicadores": [{ "nombre": "Leads", "valor": 25, "modo": "sumar" | "reemplazar" }] }
export async function POST(req: Request) {
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim();
  if (!token || !/^gsp_[a-f0-9]{40}$/.test(token)) return NextResponse.json({ error: "Falta la llave del proyecto en Authorization: Bearer." }, { status: 401 });
  const sb = supabaseAdmin();
  const { data: p } = await sb.from("proyecto").select("id, estado").eq("token_resultados", token).maybeSingle();
  if (!p) return NextResponse.json({ error: "Llave no válida." }, { status: 401 });
  if (["cerrado", "perdido"].includes(p.estado)) return NextResponse.json({ error: "El proyecto ya está cerrado." }, { status: 409 });
  const b = (await req.json().catch(() => ({}))) as { indicadores?: { nombre?: string; valor?: number; modo?: string }[] };
  const lista = (b.indicadores ?? []).filter((x) => typeof x.nombre === "string" && x.nombre.trim() && Number.isFinite(Number(x.valor))).slice(0, 50);
  if (!lista.length) return NextResponse.json({ error: "Envía al menos un indicador con nombre y valor." }, { status: 400 });
  const { data: actuales } = await sb.from("indicador_evento").select("nombre, valor").eq("proyecto_id", p.id);
  const resultado: Record<string, number> = {};
  for (const x of lista) {
    const nombre = x.nombre!.trim().slice(0, 80);
    const previo = (actuales ?? []).find((a) => a.nombre.toLocaleLowerCase("es") === nombre.toLocaleLowerCase("es"));
    const valor = x.modo === "reemplazar" ? Number(x.valor) : Number(previo?.valor ?? 0) + Number(x.valor);
    await sb.from("indicador_evento").upsert({ proyecto_id: p.id, nombre: previo?.nombre ?? nombre, valor, fuente: "api", actualizado_en: new Date().toISOString() }, { onConflict: "proyecto_id,nombre" });
    resultado[previo?.nombre ?? nombre] = valor;
  }
  return NextResponse.json({ ok: true, indicadores: resultado });
}
