import { conSesion, error, json, leerJson } from "@/lib/api";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { RECORRIDOS } from "@/lib/gasparin/recorridos";

// Guarda en qué paso va la persona; "estado" termina o descarta el recorrido.
export const PATCH = (req: Request) =>
  conSesion(async (u) => {
    const b = await leerJson<{ recorrido?: string; paso?: number; estado?: string }>(req);
    if (!b.recorrido || !RECORRIDOS[b.recorrido]) return error("Ese recorrido no existe.");
    const estado = ["en_curso", "terminado", "descartado"].includes(b.estado ?? "") ? b.estado : "en_curso";
    const paso = Number.isInteger(b.paso) && b.paso! >= 0 ? b.paso : 0;
    await supabaseAdmin().from("gasparin_recorrido").upsert({
      usuario_id: u.id, recorrido: b.recorrido, paso, estado, actualizado_en: new Date().toISOString(),
    });
    return json({ ok: true });
  });
