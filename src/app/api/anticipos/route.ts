import { conPermiso, error, json, leerJson } from "@/lib/api";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { hoyBogota } from "@/lib/formato";

// Una persona del equipo solicita un anticipo para gastos de un proyecto.
export async function POST(req: Request) {
  return conPermiso("legalizar", async (u) => {
    const b = await leerJson<{ concepto?: string; valor?: number | string; proyecto_id?: string; necesita_para?: string }>(req);
    const valor = Number(String(b.valor ?? "").replace(/\D/g, ""));
    if (!b.concepto?.trim()) return error("Cuenta para qué es el anticipo.");
    if (!(valor > 0)) return error("Escribe el valor que necesitas.");
    const fecha = typeof b.necesita_para === "string" && /^\d{4}-\d{2}-\d{2}$/.test(b.necesita_para) && b.necesita_para >= hoyBogota() ? b.necesita_para : null;
    const sb = supabaseAdmin();
    const { count } = await sb.from("anticipo").select("id", { count: "exact", head: true }).eq("usuario_id", u.id).eq("estado", "entregado").lt("entregado_en", new Date(Date.now() - 30 * 86_400_000).toISOString());
    const { error: e } = await sb.from("anticipo").insert({ usuario_id: u.id, proyecto_id: b.proyecto_id || null, concepto: b.concepto.trim(), valor, necesita_para: fecha });
    if (e) return error("No pudimos enviar la solicitud. Intenta de nuevo.", 500);
    return json({ ok: true, aviso: count ? "Tienes un anticipo de hace más de 30 días sin legalizar. Legalízalo para que te aprueben el nuevo." : null });
  });
}
