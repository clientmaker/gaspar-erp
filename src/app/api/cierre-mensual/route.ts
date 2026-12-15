import { conPermiso, error, json, leerJson, bitacora } from "@/lib/api";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { datosProvision } from "@/lib/provision-datos";
import { cop } from "@/lib/formato";

// Controlling envía a contabilidad el ingreso a provisionar del mes: queda guardado por periodo y proyecto.
export async function POST(req: Request) {
  return conPermiso("aprobarProyecto", async (u) => {
    const b = await leerJson<{ periodo?: string }>(req);
    const periodo = String(b.periodo ?? "");
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(periodo)) return error("El periodo no es válido.");
    const filas = await datosProvision(periodo);
    if (!filas.length) return error("No hay proyectos en ejecución para este periodo.");
    const ahora = new Date().toISOString();
    const { error: e } = await supabaseAdmin().from("provision_ingreso").upsert(filas.map((f) => ({
      periodo, proyecto_id: f.proyecto_id, costo_acumulado: f.costo, ingreso_facturado: f.facturado, anticipos: f.anticipos,
      provision: f.provision, reclasificar: f.reclasificar, enviado_por: u.id, enviado_en: ahora,
    })), { onConflict: "periodo,proyecto_id" });
    if (e) return error("No pudimos guardar el cierre del mes. Intenta de nuevo.", 500);
    for (const f of filas) {
      const texto = f.provision > 0 ? `ingreso a provisionar ${cop(f.provision)}` : f.provision < 0 ? `ingreso a diferir ${cop(-f.provision)}` : "sin provisión";
      await bitacora(f.proyecto_id, "cierre", `Cierre de ${periodo}: ${texto}${f.reclasificar ? ` y ${cop(f.reclasificar)} a reclasificar del anticipo` : ""}. Enviado a contabilidad.`, u.id);
    }
    return json({ ok: true, proyectos: filas.length });
  });
}
