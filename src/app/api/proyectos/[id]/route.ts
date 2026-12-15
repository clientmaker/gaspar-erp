import { conPermiso, error, json, leerJson, bitacora } from "@/lib/api";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { puede } from "@/lib/supabase/server";
import { ESTADOS } from "@/lib/formato";

type Estado = "borrador" | "propuesta" | "aprobado" | "ejecutado" | "cerrado" | "perdido";

// Transiciones permitidas y quién las hace.
const TRANSICIONES: Record<Estado, Estado[]> = {
  borrador: ["perdido"],
  propuesta: ["aprobado", "perdido"],
  aprobado: ["ejecutado"],
  ejecutado: ["cerrado", "aprobado"],
  cerrado: ["ejecutado"],
  perdido: ["propuesta"],
};

const CAMPOS_EDITABLES = ["nombre", "ciudad", "lugar", "fecha_inicio", "fecha_fin", "contacto_cliente", "condiciones_pago", "anticipo_pct", "gestion_pct", "notas", "productor_id"] as const;

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return conPermiso("cambiarEstado", async (u) => {
    const { id } = await ctx.params;
    const b = await leerJson<Record<string, unknown>>(req);
    const sb = supabaseAdmin();
    const { data: p } = await sb.from("proyecto").select("estado, codigo, centro_costo").eq("id", id).maybeSingle();
    if (!p) return error("No encontramos el proyecto. Recarga la página.", 404);
    const cambios: Record<string, unknown> = { actualizado_en: new Date().toISOString() };

    for (const c of CAMPOS_EDITABLES) if (c in b) cambios[c] = b[c] === "" ? null : b[c];

    if ("codigo" in b || "centro_costo" in b) {
      if (!puede(u, "aprobarProyecto")) return error("El código y el centro de costo los asigna el controller.", 403);
      if ("codigo" in b) cambios.codigo = String(b.codigo ?? "").trim() || null;
      if ("centro_costo" in b) cambios.centro_costo = String(b.centro_costo ?? "").trim() || null;
    }

    if (typeof b.estado === "string" && b.estado !== p.estado) {
      const nuevo = b.estado as Estado;
      if (!TRANSICIONES[p.estado as Estado]?.includes(nuevo)) return error(`El proyecto está en "${ESTADOS[p.estado]}" y desde ahí no pasa a "${ESTADOS[nuevo] ?? nuevo}". Recarga la página para ver su estado actual.`);
      if ((nuevo === "aprobado" || nuevo === "cerrado") && !puede(u, "aprobarProyecto")) return error("Aprobar y cerrar proyectos le corresponde al controller.", 403);
      if (nuevo === "cerrado") {
        const { count } = await sb.from("costo").select("id", { count: "exact", head: true }).eq("proyecto_id", id).eq("estado", "pendiente");
        if (count) return error(`Hay ${count} costos por revisar. Revísalos antes de cerrar el proyecto.`);
      }
      cambios.estado = nuevo;
      if (nuevo === "aprobado") cambios.aprobado_en = new Date().toISOString();
      if (nuevo === "cerrado") cambios.cerrado_en = new Date().toISOString();
    }

    const { error: e } = await sb.from("proyecto").update(cambios).eq("id", id);
    if (e) return error(e.code === "23505" ? "Ya existe otro proyecto con ese código." : "No pudimos guardar.", e.code === "23505" ? 409 : 500);
    if (cambios.estado) await bitacora(id, "estado", `Pasó a "${ESTADOS[cambios.estado as string]}".`, u.id);
    if (cambios.codigo !== undefined || cambios.centro_costo !== undefined) await bitacora(id, "nota", `Código ${cambios.codigo ?? p.codigo ?? "—"} · centro de costo ${cambios.centro_costo ?? p.centro_costo ?? "—"}.`, u.id);
    return json({ ok: true });
  });
}
