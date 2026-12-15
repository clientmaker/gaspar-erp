import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { resumen } from "@/lib/presupuesto";
import { codigoOrden, ordenes, provisionVigente, type Orden } from "@/lib/ordenes";
import { facturasCliente } from "@/lib/facturas";
import { ingresos, pyg, type Ingresos, type PyG } from "@/lib/ingresos";
import { revisarCierre, type Aprobacion, type Revision, type RolCierre } from "@/lib/cierre";
import { hoyBogota } from "@/lib/formato";
import { horasProyecto } from "@/lib/horas";
import { comisionProyecto } from "@/lib/comision";

export type DatosCierre = {
  estado: string; comercialId: string | null; productorId: string | null;
  margenAprobado: number | null; costoAprobado: number | null;
  notas: string; aprobaciones: Aprobacion[]; resultado: Record<string, number> | null; cerradoEn: string | null;
  ordenesConSaldo: (Orden & { codigo: string })[]; liberado: number;
  ing: Ingresos; g: PyG; revision: Revision; requeridas: RolCierre[]; horas: number;
  ocsRecibidas: boolean; provisionesCruzadas: boolean; pantallazo: string | null;
  provisiones: { periodo: string; provision: number; reclasificar: number }[];
};

export async function datosCierre(proyectoId: string): Promise<DatosCierre | null> {
  const sb = supabaseAdmin();
  const [{ data: p }, { data: acta }, { data: partidas }, { data: costos }, ocs, facturas, horas] = await Promise.all([
    sb.from("proyecto").select("estado, comercial_id, productor_id, gestion_pct, iva_pct, costo_aprobado, margen_aprobado, comision_referido, comision_pct").eq("id", proyectoId).maybeSingle(),
    sb.from("cierre_proyecto").select("*").eq("proyecto_id", proyectoId).maybeSingle(),
    sb.from("partida").select("id, cantidad, dias, valor_unitario, costo_unitario, excluir_comision").eq("proyecto_id", proyectoId),
    sb.from("costo").select("partida_id, valor, estado").eq("proyecto_id", proyectoId),
    ordenes({ proyectoId }),
    facturasCliente({ proyectoId }),
    horasProyecto(proyectoId),
  ]);
  const { data: provIng } = await sb.from("provision_ingreso").select("periodo, provision, reclasificar").eq("proyecto_id", proyectoId).order("periodo");
  const provisionesIng = (provIng ?? []).map((x) => ({ periodo: x.periodo, provision: +x.provision, reclasificar: +x.reclasificar }));
  if (!p) return null;
  const pp = (partidas ?? []).map((x) => ({ ...x, cantidad: +x.cantidad, dias: +x.dias, valor_unitario: +x.valor_unitario, costo_unitario: +x.costo_unitario }));
  const cc = (costos ?? []).map((c) => ({ ...c, valor: +c.valor }));
  const r = resumen(pp, cc, +p.gestion_pct, +p.iva_pct);
  const com = comisionProyecto(p, pp, cc, r.subtotalSinIva, r.costoReal);
  const ing = ingresos(r.subtotalSinIva, facturas, hoyBogota());
  const ordenesConSaldo = ocs.filter((o) => o.estado === "emitida" && o.cruce.saldo > 0).map((o) => ({ ...o, codigo: codigoOrden(o.numero) }));
  const provisiones = ocs.reduce((s, o) => s + provisionVigente(o), 0);
  const liberado = ordenesConSaldo.filter((o) => o.cierre_decision === "liberar").reduce((s, o) => s + o.cruce.saldo, 0);
  const g = pyg({ venta: r.subtotalSinIva, facturado: ing.facturado, costoReal: r.costoReal, provisiones, costoEquipo: horas.costo, comision: com.valor });
  const aprobaciones = (acta?.aprobaciones ?? []) as Aprobacion[];
  const requeridas: RolCierre[] = [...(p.comercial_id ? ["comercial" as const] : []), ...(p.productor_id ? ["productor" as const] : []), "controller"];
  const revision = revisarCierre({
    costosPorRevisar: (costos ?? []).filter((c) => c.estado === "pendiente").length,
    ordenesConSaldo: ordenesConSaldo.map((o) => ({ codigo: o.codigo, decision: o.cierre_decision })),
    porFacturar: ing.porFacturar,
    solicitudesPorEmitir: facturas.filter((f) => f.estado === "solicitada").length,
    aprobaciones, requeridas,
    ocsRecibidas: !!acta?.ocs_recibidas, provisionesPrevias: provisionesIng.length, provisionesCruzadas: !!acta?.provisiones_cruzadas, pantallazo: !!acta?.pantallazo_path,
  });
  return {
    estado: p.estado, comercialId: p.comercial_id, productorId: p.productor_id,
    margenAprobado: p.margen_aprobado === null ? null : +p.margen_aprobado, costoAprobado: p.costo_aprobado === null ? null : +p.costo_aprobado,
    notas: acta?.notas ?? "", aprobaciones, resultado: acta?.resultado ?? null, cerradoEn: acta?.cerrado_en ?? null,
    ordenesConSaldo, liberado, ing, g, revision, requeridas, horas: horas.horas,
    ocsRecibidas: !!acta?.ocs_recibidas, provisionesCruzadas: !!acta?.provisiones_cruzadas, pantallazo: acta?.pantallazo_path ?? null, provisiones: provisionesIng,
  };
}
