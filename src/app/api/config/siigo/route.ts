import { conPermiso, json, leerJson } from "@/lib/api";
import { supabaseAdmin } from "@/lib/supabase/admin";

// Contabilidad define la cuenta de costo de cada categoría y el comprobante y contrapartida de cada origen.
export async function PATCH(req: Request) {
  return conPermiso("configurarSiigo", async () => {
    const b = await leerJson<{
      categorias?: { id: number; cuenta_contable: string | null }[];
      origenes?: { origen: string; tipo_comprobante: string; cuenta_contrapartida: string | null }[];
    }>(req);
    const sb = supabaseAdmin();
    for (const c of b.categorias ?? []) {
      await sb.from("categoria_proveedor").update({ cuenta_contable: c.cuenta_contable?.trim() || null }).eq("id", c.id);
    }
    for (const o of b.origenes ?? []) {
      await sb.from("config_siigo").update({ tipo_comprobante: o.tipo_comprobante.trim(), cuenta_contrapartida: o.cuenta_contrapartida?.trim() || null }).eq("origen", o.origen);
    }
    return json({ ok: true });
  });
}
