import { conPermiso, error, json, leerJson, bitacora, confirmar } from "@/lib/api";
import { configSistema } from "@/lib/config";
import { generarBorradores } from "@/lib/ordenes";
import { partidasSinCosto, resumen, totalCosto } from "@/lib/presupuesto";
import { cop, pct } from "@/lib/formato";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { puede } from "@/lib/supabase/server";
import { ESTADOS } from "@/lib/formato";
import { decideComoSocio, quienDecide, socioDeProyecto } from "@/lib/socio";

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
    const { data: p } = await sb.from("proyecto").select("estado, codigo, centro_costo, gestion_pct, iva_pct, socio_aprobo_en").eq("id", id).maybeSingle();
    if (!p) return error("No encontramos el proyecto. Recarga la página.", 404);
    const cambios: Record<string, unknown> = { actualizado_en: new Date().toISOString() };
    let topes: string | null = null;
    let bajoMargen: string | null = null;
    let ordenesTras = false;

    for (const c of CAMPOS_EDITABLES) if (c in b) cambios[c] = b[c] === "" ? null : b[c];

    if ("codigo" in b || "centro_costo" in b) {
      if (!puede(u, "aprobarProyecto")) return error("El código y el centro de costo los asigna Controlling.", 403);
      if ("codigo" in b) cambios.codigo = String(b.codigo ?? "").trim() || null;
      if ("centro_costo" in b) cambios.centro_costo = String(b.centro_costo ?? "").trim() || null;
    }

    // Aprobación del socio líder antes de enviar la propuesta al cliente. Valida el margen contra el mínimo y el tope.
    if (b.aprobar_socio === true) {
      if (p.estado !== "propuesta") return error("Solo se aprueban propuestas que aún no salen al cliente.", 409);
      if (p.socio_aprobo_en) return error("Esta propuesta ya está aprobada. Recarga la página.", 409);
      const socio = await socioDeProyecto(id);
      if (!decideComoSocio(u, socio)) return error(`Esta propuesta la aprueba ${quienDecide(socio)}.`, 403);
      const { data: ps } = await sb.from("partida").select("cantidad, dias, valor_unitario, costo_unitario").eq("proyecto_id", id);
      const partidas = (ps ?? []).map((x) => ({ cantidad: +x.cantidad, dias: +x.dias, valor_unitario: +x.valor_unitario, costo_unitario: +x.costo_unitario }));
      if (!partidas.length) return error("La propuesta no tiene presupuesto. Agrega las partidas en Presupuesto antes de aprobarla.");
      const r = resumen(partidas, [], +p.gestion_pct, +p.iva_pct);
      const cfg = await configSistema();
      const m = r.margenPresupuestado;
      let nota = "";
      if (cfg.margen_minimo !== null && m < cfg.margen_minimo) {
        const msg = `El margen de esta propuesta es ${pct(m)} y el mínimo de Gaspar es ${pct(cfg.margen_minimo)}.`;
        if (cfg.bloquear_bajo_margen) return error(`${msg} Ajusta precios o costos en Presupuesto.`);
        if (!b.aceptar_margen) return confirmar(msg, "aceptar_margen", "¿Aprobarla de todos modos? Quedará en la bitácora con tu nombre.");
        nota = ` Margen ${pct(m)}, por debajo del mínimo de ${pct(cfg.margen_minimo)}.`;
      } else if (cfg.margen_validar !== null && m > cfg.margen_validar) {
        const msg = `El margen de esta propuesta es ${pct(m)}, por encima del ${pct(cfg.margen_validar)} que pide validación.`;
        if (!b.aceptar_margen) return confirmar(msg, "aceptar_margen", "¿Validas el margen y apruebas la propuesta? Quedará en la bitácora con tu nombre.");
        nota = ` Margen validado: ${pct(m)}, por encima del ${pct(cfg.margen_validar)}.`;
      } else nota = ` Margen ${pct(m)}.`;
      const ahora = new Date().toISOString();
      await sb.from("proyecto").update({ socio_aprobo_por: u.id, socio_aprobo_en: ahora, presentado_en: ahora, actualizado_en: ahora }).eq("id", id);
      await bitacora(id, "estado", `${u.nombre} aprobó la propuesta para enviarla al cliente.${nota}`, u.id);
      return json({ ok: true });
    }

    if (typeof b.estado === "string" && b.estado !== p.estado) {
      const nuevo = b.estado as Estado;
      if (!TRANSICIONES[p.estado as Estado]?.includes(nuevo)) return error(`El proyecto está en "${ESTADOS[p.estado]}" y desde ahí no pasa a "${ESTADOS[nuevo] ?? nuevo}". Recarga la página para ver su estado actual.`);
      if ((nuevo === "aprobado" || nuevo === "cerrado") && !puede(u, "aprobarProyecto")) return error("Pasar a producción y cerrar proyectos le corresponde a Controlling.", 403);
      if (nuevo === "cerrado") return error("El proyecto se cierra desde la pestaña Cierre, con su acta.", 409);
      // Al pasar de propuesta a producción se fija el tope de costo de cada partida y el margen aprobado.
      if (nuevo === "aprobado" && p.estado === "propuesta") {
        if (!p.socio_aprobo_en) return error("La propuesta aún no tiene la aprobación del socio líder. Primero debe aprobarla y enviarse al cliente.", 409);
        const { data: ps } = await sb.from("partida").select("id, concepto, cantidad, dias, valor_unitario, costo_unitario").eq("proyecto_id", id);
        const partidas = (ps ?? []).map((x) => ({ ...x, cantidad: +x.cantidad, dias: +x.dias, valor_unitario: +x.valor_unitario, costo_unitario: +x.costo_unitario }));
        if (!partidas.length) return error("El proyecto no tiene presupuesto. Agrega las partidas en Presupuesto antes de pasarlo a producción.");
        const sinCosto = partidasSinCosto(partidas);
        if (sinCosto.length) {
          const nombres = sinCosto.slice(0, 3).map((x) => `«${x.concepto}»`).join(", ");
          return error(`Falta el costo de ${sinCosto.length === 1 ? "una partida" : `${sinCosto.length} partidas`}: ${nombres}${sinCosto.length > 3 ? " y otras" : ""}. Pon al menos un costo estimado en Presupuesto; ese valor será el tope de gasto.`);
        }
        const gestion = "gestion_pct" in b ? Number(b.gestion_pct) : +p.gestion_pct;
        const r = resumen(partidas, [], gestion, +p.iva_pct);
        const cfg = await configSistema();
        if (cfg.margen_minimo !== null && r.margenPresupuestado < cfg.margen_minimo) {
          const msg = `El margen de este proyecto es ${pct(r.margenPresupuestado)} y el mínimo de Gaspar es ${pct(cfg.margen_minimo)}.`;
          if (cfg.bloquear_bajo_margen) return error(`${msg} Ajusta precios o costos en Presupuesto, o pide al gerente general que revise el mínimo.`);
          if (!b.aceptar_margen) return confirmar(msg, "aceptar_margen", "¿Pasarlo a producción de todos modos? Quedará en la bitácora con tu nombre.");
          bajoMargen = msg;
        }
        for (const x of partidas) await sb.from("partida").update({ tope_costo: totalCosto(x) }).eq("id", x.id);
        cambios.costo_aprobado = r.costoPresupuestado;
        cambios.margen_aprobado = Math.round(r.margenPresupuestado * 10000) / 10000;
        topes = `Topes fijados: costo aprobado ${cop(r.costoPresupuestado)}, margen ${pct(r.margenPresupuestado)}.`;
        ordenesTras = true;
      }
      cambios.estado = nuevo;
      if (p.estado === "cerrado") await sb.from("cierre_proyecto").update({ cerrado_en: null, cerrado_por: null }).eq("proyecto_id", id);
      if (nuevo === "aprobado") cambios.aprobado_en = new Date().toISOString();
      if (nuevo === "perdido") {
        cambios.perdido_en = new Date().toISOString();
        cambios.motivo_perdida = typeof b.motivo_perdida === "string" && b.motivo_perdida.trim() ? b.motivo_perdida.trim().slice(0, 200) : null;
      }
      if (p.estado === "perdido") { cambios.perdido_en = null; cambios.motivo_perdida = null; }
    }

    const { error: e } = await sb.from("proyecto").update(cambios).eq("id", id);
    if (e) return error(e.code === "23505" ? "Ya existe otro proyecto con ese código." : "No pudimos guardar.", e.code === "23505" ? 409 : 500);
    if (cambios.estado) await bitacora(id, "estado", `Pasó a "${ESTADOS[cambios.estado as string]}".${cambios.motivo_perdida ? ` Motivo: ${cambios.motivo_perdida}.` : ""}${topes ? ` ${topes}` : ""}`, u.id);
    if (ordenesTras) {
      const oc = await generarBorradores(id, u.id);
      if (oc.creadas) await bitacora(id, "orden", `Quedaron ${oc.creadas === 1 ? "una orden de compra" : `${oc.creadas} órdenes de compra`} en borrador, una por proveedor.`, u.id);
    }
    if (bajoMargen) await bitacora(id, "margen", `${u.nombre} aprobó el proyecto bajo el margen mínimo. ${bajoMargen}`, u.id);
    if (cambios.codigo !== undefined || cambios.centro_costo !== undefined) await bitacora(id, "nota", `Código ${cambios.codigo ?? p.codigo ?? "—"} · centro de costo ${cambios.centro_costo ?? p.centro_costo ?? "—"}.`, u.id);
    return json({ ok: true });
  });
}
