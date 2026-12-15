import { conPermiso, error, json, leerJson } from "@/lib/api";
import { supabaseAdmin } from "@/lib/supabase/admin";

const DIAS = ["dias_entrevista", "dias_propuesta", "dias_evento_proximo", "dias_cierre", "dias_legalizacion"] as const;

// Reglas generales del sistema. Solo el administrador y el gerente general.
export async function PATCH(req: Request) {
  return conPermiso("configurarSistema", async (u) => {
    const b = await leerJson<Record<string, unknown>>(req);
    const cambios: Record<string, unknown> = { actualizado_por: u.id, actualizado_en: new Date().toISOString() };

    if ("margen_minimo" in b) {
      if (b.margen_minimo === null || b.margen_minimo === "") cambios.margen_minimo = null;
      else {
        const m = Number(b.margen_minimo);
        if (!(m >= 0 && m < 1)) return error("El margen mínimo debe estar entre 0 % y 99 %.");
        cambios.margen_minimo = m;
      }
    }
    if ("nps_automatico" in b) cambios.nps_automatico = !!b.nps_automatico;
    if ("margen_validar" in b) {
      if (b.margen_validar === null || b.margen_validar === "") cambios.margen_validar = null;
      else {
        const m = Number(b.margen_validar);
        if (!(m > 0 && m < 1)) return error("El margen que pide validación debe estar entre 1 % y 99 %.");
        cambios.margen_validar = m;
      }
    }
    if ("bloquear_bajo_margen" in b) cambios.bloquear_bajo_margen = !!b.bloquear_bajo_margen;
    if ("tolerancia_pct" in b) {
      const t = Number(b.tolerancia_pct);
      if (!(t >= 0 && t <= 1)) return error("La tolerancia en porcentaje debe estar entre 0 % y 100 %.");
      cambios.tolerancia_pct = t;
    }
    if ("tolerancia_valor" in b) {
      const v = Number(b.tolerancia_valor);
      if (!(v >= 0)) return error("La tolerancia en pesos no puede ser negativa.");
      cambios.tolerancia_valor = Math.round(v);
    }
    for (const d of DIAS) {
      if (!(d in b)) continue;
      const n = Number(b[d]);
      if (!(Number.isInteger(n) && n >= 1 && n <= 365)) return error("Los días de las alertas deben ser un número entero entre 1 y 365.");
      cambios[d] = n;
    }
    for (const t of ["empresa_razon_social", "empresa_nit", "empresa_direccion", "oc_condiciones"] as const) {
      if (t in b) cambios[t] = String(b[t] ?? "").trim().slice(0, 2000) || null;
    }
    const { error: e } = await supabaseAdmin().from("config_sistema").update(cambios).eq("id", true);
    if (e) return error("No pudimos guardar la configuración. Intenta de nuevo en un momento.", 500);
    return json({ ok: true });
  });
}
