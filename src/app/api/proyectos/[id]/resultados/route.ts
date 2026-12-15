import { conPermiso, error, json, leerJson } from "@/lib/api";
import { supabaseAdmin } from "@/lib/supabase/admin";

type Fila = { id?: string; nombre?: string; valor?: number | string; meta?: number | string | null; unidad?: string };
const num = (v: unknown) => (v === null || v === undefined || v === "" ? null : Number(String(v).replace(/\./g, "").replace(",", ".")));

// Guarda la tabla de indicadores del proyecto (reemplaza la lista).
export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return conPermiso("registrarResultados", async () => {
    const { id } = await ctx.params;
    const b = await leerJson<{ indicadores?: Fila[] }>(req);
    const filas = (b.indicadores ?? []).filter((f) => f.nombre?.trim());
    const nombres = filas.map((f) => f.nombre!.trim().toLocaleLowerCase("es"));
    if (new Set(nombres).size !== nombres.length) return error("Hay dos indicadores con el mismo nombre.");
    for (const f of filas) if (!Number.isFinite(num(f.valor) ?? 0) || (f.meta != null && f.meta !== "" && !Number.isFinite(num(f.meta)))) return error(`Revisa el valor o la meta de «${f.nombre}».`);
    const sb = supabaseAdmin();
    const { data: actuales } = await sb.from("indicador_evento").select("id, nombre, valor, fuente").eq("proyecto_id", id);
    const quedan = new Set(filas.map((f) => f.id).filter(Boolean));
    const borrar = (actuales ?? []).filter((a) => !quedan.has(a.id)).map((a) => a.id);
    if (borrar.length) await sb.from("indicador_evento").delete().in("id", borrar);
    for (const [i, f] of filas.entries()) {
      const previo = (actuales ?? []).find((a) => a.id === f.id);
      const valor = num(f.valor) ?? 0;
      const fila = { proyecto_id: id, nombre: f.nombre!.trim().slice(0, 80), valor, meta: num(f.meta), unidad: f.unidad?.trim() || null, orden: i, actualizado_en: new Date().toISOString(),
        fuente: previo && +previo.valor === valor ? previo.fuente : "manual" };
      const { error: e } = previo ? await sb.from("indicador_evento").update(fila).eq("id", previo.id) : await sb.from("indicador_evento").insert(fila);
      if (e) return error("No pudimos guardar los resultados. Intenta de nuevo.", 500);
    }
    return json({ ok: true });
  });
}
