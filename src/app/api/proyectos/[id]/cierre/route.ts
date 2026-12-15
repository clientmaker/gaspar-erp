import { bitacora, confirmar, conPermiso, error, json, leerJson } from "@/lib/api";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { puede } from "@/lib/supabase/server";
import { datosCierre } from "@/lib/cierre-datos";
import { ROLES_CIERRE, type Aprobacion, type RolCierre } from "@/lib/cierre";
import { codigoOrden } from "@/lib/ordenes";
import { cop, pct, hoyBogota } from "@/lib/formato";
import { configSistema } from "@/lib/config";
import { enviarEncuesta, prepararEncuesta } from "@/lib/encuestas";

async function guardarActa(proyectoId: string, cambios: Record<string, unknown>) {
  await supabaseAdmin().from("cierre_proyecto").upsert({ proyecto_id: proyectoId, ...cambios, actualizado_en: new Date().toISOString() });
}

// Prepara el acta: notas, decisión sobre cada saldo de orden y aprobaciones.
export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return conPermiso("verPresupuesto", async (u) => {
    const { id } = await ctx.params;
    const b = await leerJson<{ notas?: string; orden_id?: string; decision?: string; nota?: string; aprobar?: RolCierre; retirar?: RolCierre; ocs_recibidas?: boolean; provisiones_cruzadas?: boolean }>(req);
    const d = await datosCierre(id);
    if (!d) return error("No encontramos el proyecto. Recarga la página.", 404);
    if (d.estado !== "ejecutado") return error("El acta se prepara cuando el evento ya se realizó y el proyecto está por cerrar.", 409);
    const sb = supabaseAdmin();

    if (typeof b.notas === "string") await guardarActa(id, { notas: b.notas.trim() || null, aprobaciones: d.aprobaciones });

    for (const k of ["ocs_recibidas", "provisiones_cruzadas"] as const) {
      if (typeof b[k] !== "boolean") continue;
      if (!puede(u, "aprobarProyecto")) return error("Esta verificación la hace Controlling.", 403);
      await guardarActa(id, { [k]: b[k], aprobaciones: d.aprobaciones, notas: d.notas || null });
      const texto = k === "ocs_recibidas" ? "todas las órdenes de compra están recibidas en el sistema contable" : "el ingreso quedó cruzado con las provisiones previas y contabilidad tiene el aviso para reclasificar";
      await bitacora(id, "cierre", `${u.nombre} ${b[k] ? "confirmó que" : "retiró la confirmación de que"} ${texto}.`, u.id);
    }

    if (b.orden_id) {
      if (!puede(u, "aprobarProyecto")) return error("El saldo de las órdenes lo decide Controlling.", 403);
      const o = d.ordenesConSaldo.find((x) => x.id === b.orden_id);
      if (!o) return error("Esa orden ya no tiene saldo. Recarga la página.", 409);
      const decision = b.decision === "provisionar" || b.decision === "liberar" ? b.decision : null;
      await sb.from("orden_compra").update({ cierre_decision: decision, cierre_nota: b.nota?.trim() || null }).eq("id", o.id);
      if (decision) await bitacora(id, "cierre", `${u.nombre} decidió ${decision === "liberar" ? "liberar" : "provisionar"} el saldo de ${codigoOrden(o.numero)} (${cop(o.cruce.saldo)}).`, u.id);
    }

    const rol = b.aprobar ?? b.retirar;
    if (rol) {
      if (!(rol in ROLES_CIERRE)) return error("Rol no válido.");
      const habilitado = rol === "controller" ? puede(u, "aprobarProyecto") : rol === "comercial" ? u.id === d.comercialId || puede(u, "aprobarProyecto") : u.id === d.productorId || puede(u, "aprobarProyecto");
      if (!habilitado) return error(`Esta aprobación le corresponde al ${ROLES_CIERRE[rol].toLowerCase()} del proyecto.`, 403);
      let aprobaciones: Aprobacion[] = d.aprobaciones.filter((a) => a.rol !== rol);
      if (b.aprobar) aprobaciones = [...aprobaciones, { rol, usuario_id: u.id, nombre: u.nombre, fecha: hoyBogota() }];
      await guardarActa(id, { aprobaciones, notas: d.notas || null });
      await bitacora(id, "cierre", `${u.nombre} ${b.aprobar ? "aprobó" : "retiró la aprobación de"} el cierre como ${ROLES_CIERRE[rol].toLowerCase()}.`, u.id);
    }
    return json({ ok: true });
  });
}

// Cierra el proyecto: guarda la foto del resultado y lo pasa a Cerrado.
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return conPermiso("aprobarProyecto", async (u) => {
    const { id } = await ctx.params;
    const b = await leerJson<{ aceptar_advertencias?: boolean }>(req);
    const d = await datosCierre(id);
    if (!d) return error("No encontramos el proyecto. Recarga la página.", 404);
    if (d.estado !== "ejecutado") return error("Solo se cierra un proyecto cuyo evento ya se realizó.", 409);
    if (d.revision.bloqueos.length) return error(`Antes de cerrar: ${d.revision.bloqueos.join(" ")}`, 409);
    if (d.revision.advertencias.length && !b.aceptar_advertencias) {
      return confirmar(d.revision.advertencias.join(" "), "aceptar_advertencias", "¿Cerrar el proyecto de todos modos?");
    }
    const resultado = {
      ingresos: d.g.ingresos, facturado: d.ing.facturado, costoReal: d.g.costoReal, provisiones: d.g.provisiones, liberado: d.liberado,
      utilidad: d.g.utilidad, margen: d.g.margen, margenAprobado: d.margenAprobado ?? 0, costoAprobado: d.costoAprobado ?? 0,
      cartera: d.ing.cartera, porFacturar: d.ing.porFacturar, horas: d.horas, comision: d.g.comision, costoEquipo: d.g.costoEquipo, utilidadDespuesEquipo: d.g.utilidadDespuesEquipo,
    };
    const ahora = new Date().toISOString();
    await guardarActa(id, { resultado, cerrado_por: u.id, cerrado_en: ahora, aprobaciones: d.aprobaciones, notas: d.notas || null });
    await supabaseAdmin().from("proyecto").update({ estado: "cerrado", cerrado_en: ahora, actualizado_en: ahora }).eq("id", id);
    const dif = d.margenAprobado !== null ? ` (aprobado ${pct(d.margenAprobado)})` : "";
    await bitacora(id, "estado", `${u.nombre} cerró el proyecto. Utilidad final ${cop(d.g.utilidad)}, margen ${pct(d.g.margen)}${dif}.${d.revision.advertencias.length ? ` Cerrado con observaciones: ${d.revision.advertencias.join(" ")}` : ""}`, u.id);
    // Encuesta de satisfacción: queda lista y, si la configuración lo pide, sale de una vez.
    const enc = await prepararEncuesta(id, u.id);
    if (enc && (await configSistema()).nps_automatico) {
      const r = await enviarEncuesta(enc.id);
      if (r.ok) await bitacora(id, "encuesta", "Se envió la encuesta de satisfacción al cliente.", u.id);
    }
    return json({ ok: true });
  });
}
