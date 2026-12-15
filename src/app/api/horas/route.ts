import { conPermiso, error, json, leerJson } from "@/lib/api";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { puede } from "@/lib/supabase/server";
import { ACTIVIDADES } from "@/lib/horas";
import { hoyBogota } from "@/lib/formato";

// Cada persona registra sus horas; el costo por hora vigente queda guardado en el registro.
export async function POST(req: Request) {
  return conPermiso("registrarHoras", async (u) => {
    const b = await leerJson<{ proyecto_id?: string; cliente_id?: string; fecha?: string; horas?: number | string; actividad?: string; nota?: string }>(req);
    const horas = Math.round(Number(String(b.horas ?? "").replace(",", ".")) * 4) / 4;
    if (!(horas > 0) || horas > 24) return error("Escribe las horas: entre 0,25 y 24 por registro.");
    const fecha = typeof b.fecha === "string" && /^\d{4}-\d{2}-\d{2}$/.test(b.fecha) ? b.fecha : hoyBogota();
    if (fecha > hoyBogota()) return error("No se registran horas en fechas futuras.");
    const actividad = b.actividad && b.actividad in ACTIVIDADES ? b.actividad : "produccion";
    if (!b.proyecto_id && !b.cliente_id && actividad !== "administrativo") return error("Elige el proyecto o el cliente. Si es trabajo interno, marca la actividad como administrativa.");
    const sb = supabaseAdmin();
    const { data: yo } = await sb.from("usuario").select("costo_hora").eq("id", u.id).single();
    const { error: e } = await sb.from("registro_hora").insert({
      usuario_id: u.id, proyecto_id: b.proyecto_id || null, cliente_id: b.proyecto_id ? null : b.cliente_id || null,
      fecha, horas, actividad, nota: b.nota?.trim() || null, costo_hora: yo?.costo_hora ?? 0,
    });
    if (e) return error("No pudimos guardar las horas. Intenta de nuevo.", 500);
    return json({ ok: true });
  });
}

export async function DELETE(req: Request) {
  return conPermiso("registrarHoras", async (u) => {
    const id = new URL(req.url).searchParams.get("id");
    if (!id) return error("Falta el registro.");
    const sb = supabaseAdmin();
    const { data: r } = await sb.from("registro_hora").select("usuario_id").eq("id", id).maybeSingle();
    if (!r) return error("Ese registro ya no existe. Recarga la página.", 404);
    if (r.usuario_id !== u.id && !puede(u, "verHorasEquipo")) return error("Solo puedes borrar tus propias horas.", 403);
    await sb.from("registro_hora").delete().eq("id", id);
    return json({ ok: true });
  });
}
