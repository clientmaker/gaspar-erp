import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { resolverProveedor } from "@/lib/terceros";
import { agruparPorProveedor, cruceOrden, totalCosto, type CruceOrden } from "@/lib/presupuesto";

export type ItemOrden = { id: string; partida_id: string | null; descripcion: string; cantidad: number; dias: number; valor_unitario: number; valor_total: number };
export type Orden = {
  id: string; numero: number; proyecto_id: string; proveedor: string; nit: string | null;
  estado: "borrador" | "emitida" | "anulada"; numero_siigo: string | null; notas: string | null;
  creado_en: string; emitida_en: string | null; items: ItemOrden[]; cruce: CruceOrden;
  proveedor_id: string | null; cierre_decision: "provisionar" | "liberar" | null; cierre_nota: string | null;
};

export const codigoOrden = (numero: number) => `OC-${String(numero).padStart(4, "0")}`;

// Arma (o rehace) los borradores: una orden por proveedor con las partidas que aún no están en una orden emitida.
export async function generarBorradores(proyectoId: string, usuarioId: string | null): Promise<{ creadas: number; sinProveedor: string[] }> {
  const sb = supabaseAdmin();
  const [{ data: partidas }, { data: emitidas }] = await Promise.all([
    sb.from("partida").select("id, concepto, descripcion, cantidad, dias, valor_unitario, costo_unitario, proveedor, cotizacion_id").eq("proyecto_id", proyectoId).order("orden"),
    sb.from("orden_compra").select("id, orden_compra_item(partida_id)").eq("proyecto_id", proyectoId).eq("estado", "emitida"),
  ]);
  const ocupadas = new Set((emitidas ?? []).flatMap((o) => (o.orden_compra_item as { partida_id: string | null }[]).map((i) => i.partida_id)));
  const libres = (partidas ?? [])
    .filter((p) => !ocupadas.has(p.id))
    .map((p) => ({ ...p, cantidad: +p.cantidad, dias: +p.dias, valor_unitario: +p.valor_unitario, costo_unitario: +p.costo_unitario }));

  await sb.from("orden_compra").delete().eq("proyecto_id", proyectoId).eq("estado", "borrador");

  // El NIT sale de la cotización de la partida o de una orden anterior al mismo proveedor.
  const cotIds = [...new Set(libres.map((p) => p.cotizacion_id).filter(Boolean))] as string[];
  const { data: cots } = cotIds.length ? await sb.from("cotizacion").select("id, nit").in("id", cotIds) : { data: [] };
  const nitCot = new Map((cots ?? []).map((c) => [c.id, c.nit as string | null]));

  let creadas = 0;
  for (const g of agruparPorProveedor(libres)) {
    // Primero el proveedor creado en el sistema; si no existe, la cotización o una orden anterior.
    const prov = await resolverProveedor({ nombre: g.proveedor });
    let nit = prov?.nit ?? g.partidas.map((p) => (p.cotizacion_id ? nitCot.get(p.cotizacion_id) : null)).find(Boolean) ?? null;
    if (!nit) {
      const { data: previa } = await sb.from("orden_compra").select("nit").ilike("proveedor", g.proveedor).not("nit", "is", null).limit(1).maybeSingle();
      nit = previa?.nit ?? null;
    }
    const { data: oc } = await sb.from("orden_compra").insert({ proyecto_id: proyectoId, proveedor: prov?.razon_social ?? g.proveedor, proveedor_id: prov?.id ?? null, nit, creado_por: usuarioId }).select("id").single();
    if (!oc) continue;
    await sb.from("orden_compra_item").insert(g.partidas.map((p) => ({
      orden_id: oc.id, partida_id: p.id, descripcion: p.descripcion ? `${p.concepto}: ${p.descripcion}` : p.concepto,
      cantidad: p.cantidad, dias: p.dias, valor_unitario: p.costo_unitario, valor_total: totalCosto(p),
    })));
    creadas++;
  }
  const sinProveedor = [...new Set(libres.filter((p) => !(p.proveedor ?? "").trim() && totalCosto(p) > 0).map((p) => p.concepto))];
  return { creadas, sinProveedor };
}

// Órdenes con sus ítems y el cruce contra las facturas.
export async function ordenes(filtro: { proyectoId?: string; estado?: Orden["estado"] }): Promise<Orden[]> {
  const sb = supabaseAdmin();
  let q = sb.from("orden_compra").select("*, orden_compra_item(*)").order("numero");
  if (filtro.proyectoId) q = q.eq("proyecto_id", filtro.proyectoId);
  if (filtro.estado) q = q.eq("estado", filtro.estado);
  const { data } = await q;
  const lista = data ?? [];
  const proyectos = [...new Set(lista.map((o) => o.proyecto_id))];
  const { data: costos } = proyectos.length ? await sb.from("costo").select("proyecto_id, partida_id, valor, estado").in("proyecto_id", proyectos) : { data: [] };
  return lista.map((o) => {
    const items = (o.orden_compra_item as ItemOrden[]).map((i) => ({ ...i, cantidad: +i.cantidad, dias: +i.dias, valor_unitario: +i.valor_unitario, valor_total: +i.valor_total }));
    const cc = (costos ?? []).filter((c) => c.proyecto_id === o.proyecto_id).map((c) => ({ partida_id: c.partida_id, valor: +c.valor, estado: c.estado }));
    const { orden_compra_item: _i, ...resto } = o;
    return { ...resto, items, cruce: cruceOrden(items, cc) } as Orden;
  });
}

// Lo que una orden sigue provisionando: el saldo de una orden emitida, salvo que al cierre se haya liberado.
export const provisionVigente = (o: Pick<Orden, "estado" | "cierre_decision" | "cruce">) =>
  o.estado === "emitida" && o.cierre_decision !== "liberar" ? o.cruce.saldo : 0;
