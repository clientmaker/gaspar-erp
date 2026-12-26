import { conPermiso, error, json, leerJson } from "@/lib/api";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { puede } from "@/lib/supabase/server";
import { AREAS, ESTADOS_TAREA, PRIORIDADES } from "@/lib/trafico";

type Cuerpo = {
  id?: string; proyecto_id?: string | null; titulo?: string; notas?: string | null; area?: string;
  responsable_id?: string | null; fecha_entrega?: string | null; prioridad?: string; estado?: string;
};

const fechaValida = (f: unknown) => (typeof f === "string" && /^\d{4}-\d{2}-\d{2}$/.test(f) ? f : null);

// Campos de una tarea a partir de lo que llega; solo los que vienen.
function campos(b: Cuerpo) {
  const c: Record<string, unknown> = {};
  if ("titulo" in b) c.titulo = (b.titulo ?? "").trim();
  if ("notas" in b) c.notas = b.notas?.trim() || null;
  if ("proyecto_id" in b) c.proyecto_id = b.proyecto_id || null;
  if ("responsable_id" in b) c.responsable_id = b.responsable_id || null;
  if ("fecha_entrega" in b) c.fecha_entrega = fechaValida(b.fecha_entrega);
  if (b.area && b.area in AREAS) c.area = b.area;
  if (b.prioridad && b.prioridad in PRIORIDADES) c.prioridad = b.prioridad;
  if (b.estado && b.estado in ESTADOS_TAREA) {
    c.estado = b.estado;
    c.terminada_en = b.estado === "lista" ? new Date().toISOString() : null;
  }
  return c;
}

export async function POST(req: Request) {
  return conPermiso("gestionarTrafico", async (u) => {
    const b = await leerJson<Cuerpo>(req);
    const c = campos(b);
    if (!c.titulo) return error("Escribe qué hay que hacer.");
    const { data, error: e } = await supabaseAdmin().from("trafico_tarea").insert({ ...c, creado_por: u.id }).select("id").single();
    if (e) return error("No pudimos crear la tarea. Intenta de nuevo.", 500);
    return json({ ok: true, id: data.id });
  });
}

// Quien gestiona el tráfico edita todo; el responsable de una tarea puede cambiar su estado y sus notas.
export async function PATCH(req: Request) {
  return conPermiso("verTrafico", async (u) => {
    const b = await leerJson<Cuerpo>(req);
    if (!b.id) return error("Falta la tarea.");
    const sb = supabaseAdmin();
    const { data: t } = await sb.from("trafico_tarea").select("responsable_id, estado").eq("id", b.id).maybeSingle();
    if (!t) return error("Esa tarea ya no existe. Recarga la página.", 404);
    const gestiona = puede(u, "gestionarTrafico");
    if (!gestiona && t.responsable_id !== u.id) return error("Solo puedes actualizar las tareas que tienes a cargo.", 403);
    const c = campos(gestiona ? b : { estado: b.estado, ...("notas" in b ? { notas: b.notas } : {}) });
    if ("titulo" in c && !c.titulo) return error("La tarea necesita un título.");
    if (c.estado === t.estado) { delete c.estado; delete c.terminada_en; }
    const { error: e } = await sb.from("trafico_tarea").update({ ...c, actualizado_en: new Date().toISOString() }).eq("id", b.id);
    if (e) return error("No pudimos guardar el cambio. Intenta de nuevo.", 500);
    return json({ ok: true });
  });
}

export async function DELETE(req: Request) {
  return conPermiso("gestionarTrafico", async () => {
    const id = new URL(req.url).searchParams.get("id");
    if (!id) return error("Falta la tarea.");
    await supabaseAdmin().from("trafico_tarea").delete().eq("id", id);
    return json({ ok: true });
  });
}
