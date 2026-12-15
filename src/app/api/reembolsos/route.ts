import { conPermiso, error, json, leerJson } from "@/lib/api";
import { supabaseAdmin } from "@/lib/supabase/admin";

// Contabilidad marca como pagados los reembolsos de gastos que el equipo pagó de su bolsillo.
export async function POST(req: Request) {
  return conPermiso("registrarFactura", async () => {
    const b = await leerJson<{ ids?: string[]; referencia?: string }>(req);
    const ids = (b.ids ?? []).filter((x) => typeof x === "string");
    if (!ids.length) return error("Elige los gastos a reembolsar.");
    await supabaseAdmin().from("costo").update({ reembolsado_en: new Date().toISOString(), reembolso_referencia: b.referencia?.trim() || null })
      .in("id", ids).eq("reembolsable", true).eq("estado", "aprobado").is("reembolsado_en", null);
    return json({ ok: true });
  });
}
