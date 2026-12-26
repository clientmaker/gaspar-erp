import { conPermiso, error, json, leerJson } from "@/lib/api";
import { supabaseAdmin } from "@/lib/supabase/admin";

// Borra los datos de prueba para empezar con proyectos reales. Solo socios y administrador; no se puede deshacer.
export async function POST(req: Request) {
  return conPermiso("limpiarDatosPrueba", async (u) => {
    const b = await leerJson<{ confirmar?: boolean }>(req);
    if (b.confirmar !== true) return error("Confirma que quieres borrar los datos de prueba.");
    const { data, error: e } = await supabaseAdmin().rpc("limpiar_datos_prueba");
    if (e) return error("No pudimos borrar los datos de prueba. Intenta de nuevo.", 500);
    console.info("Datos de prueba borrados por", u.id, data);
    return json({ ok: true, borrado: data });
  });
}
