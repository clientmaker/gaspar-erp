import { conPermiso, error, json } from "@/lib/api";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { leerCsv } from "@/lib/resultados";

// Carga un CSV: tabla de indicadores, o lista de registros (se cuenta como el indicador elegido).
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return conPermiso("registrarResultados", async () => {
    const { id } = await ctx.params;
    const f = await req.formData();
    const archivo = f.get("archivo");
    if (!(archivo instanceof File) || archivo.size === 0) return error("Adjunta el archivo CSV.");
    if (archivo.size > 20 * 1024 * 1024) return error("El archivo pesa más de 20 MB.");
    const r = leerCsv(await archivo.text());
    const sb = supabaseAdmin();
    const ahora = new Date().toISOString();
    if (r.tipo === "indicadores") {
      if (!r.filas.length) return error("No encontramos filas con indicador y valor en el archivo.");
      for (const x of r.filas) {
        await sb.from("indicador_evento").upsert({ proyecto_id: id, nombre: x.nombre.slice(0, 80), valor: x.valor, ...(x.meta !== null ? { meta: x.meta } : {}), fuente: "csv", actualizado_en: ahora }, { onConflict: "proyecto_id,nombre" });
      }
      return json({ ok: true, mensaje: `Actualizamos ${r.filas.length} indicadores.` });
    }
    const nombre = String(f.get("nombre") ?? "").trim() || "Leads";
    if (!r.total) return error("El archivo no tiene registros debajo del encabezado.");
    await sb.from("indicador_evento").upsert({ proyecto_id: id, nombre: nombre.slice(0, 80), valor: r.total, fuente: "csv", actualizado_en: ahora }, { onConflict: "proyecto_id,nombre" });
    return json({ ok: true, mensaje: `Contamos ${r.total.toLocaleString("es-CO")} registros como «${nombre}». Los datos personales del archivo no se guardan.` });
  });
}
