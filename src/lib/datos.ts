import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { realPorPartida, resumen, totalCosto, type Resumen } from "@/lib/presupuesto";

export type ProyectoFila = {
  id: string;
  codigo: string | null;
  centro_costo: string | null;
  nombre: string;
  estado: "borrador" | "propuesta" | "aprobado" | "ejecutado" | "cerrado" | "perdido";
  cliente: string | null;
  cliente_id: string | null;
  comercial: string | null;
  fecha_inicio: string | null;
  fecha_fin: string | null;
  gestion_pct: number;
  iva_pct: number;
  presentado_en: string | null;
  aprobado_en: string | null;
  perdido_en: string | null;
  motivo_perdida: string | null;
  creado_en: string;
  actualizado_en: string;
  partidas: number;
  pendientes: { valor: number; creado_en: string }[];
  resumen: Resumen;
  costoAprobado: number | null;
  detallePartidas: { concepto: string; tope: number | null; costo: number; real: number; cotizado: boolean }[];
};

// Todos los proyectos con su resumen financiero. El volumen de Gaspar (unos 220 al año) cabe en una consulta.
export async function proyectosConResumen(estados?: ProyectoFila["estado"][]): Promise<ProyectoFila[]> {
  const sb = supabaseAdmin();
  let q = sb
    .from("proyecto")
    .select("id, codigo, centro_costo, nombre, estado, fecha_inicio, fecha_fin, gestion_pct, iva_pct, cliente_id, costo_aprobado, presentado_en, aprobado_en, perdido_en, motivo_perdida, creado_en, actualizado_en, cliente(nombre), comercial:usuario!proyecto_comercial_id_fkey(nombre)")
    .order("creado_en", { ascending: false });
  if (estados?.length) q = q.in("estado", estados);
  const { data: proyectos, error } = await q;
  if (error) throw new Error(error.message);
  const ids = (proyectos ?? []).map((p) => p.id);
  if (ids.length === 0) return [];
  const [{ data: partidas }, { data: costos }] = await Promise.all([
    sb.from("partida").select("id, proyecto_id, concepto, cantidad, dias, valor_unitario, costo_unitario, tope_costo, fuente_costo").in("proyecto_id", ids),
    sb.from("costo").select("proyecto_id, partida_id, valor, estado, creado_en").in("proyecto_id", ids),
  ]);
  return (proyectos ?? []).map((p) => {
    const pp = (partidas ?? []).filter((x) => x.proyecto_id === p.id).map((x) => ({ ...x, cantidad: +x.cantidad, dias: +x.dias, valor_unitario: +x.valor_unitario, costo_unitario: +x.costo_unitario }));
    const cc = (costos ?? []).filter((x) => x.proyecto_id === p.id).map((x) => ({ ...x, valor: +x.valor }));
    const cliente = p.cliente as unknown as { nombre: string } | null;
    const comercial = p.comercial as unknown as { nombre: string } | null;
    return {
      id: p.id, codigo: p.codigo, centro_costo: p.centro_costo, nombre: p.nombre, estado: p.estado,
      cliente: cliente?.nombre ?? null, cliente_id: (p.cliente_id as string | null) ?? null, comercial: comercial?.nombre ?? null,
      fecha_inicio: p.fecha_inicio, fecha_fin: p.fecha_fin, gestion_pct: +p.gestion_pct, iva_pct: +p.iva_pct,
      presentado_en: p.presentado_en, aprobado_en: p.aprobado_en, perdido_en: p.perdido_en, motivo_perdida: p.motivo_perdida, creado_en: p.creado_en, actualizado_en: p.actualizado_en,
      partidas: pp.length,
      pendientes: cc.filter((c) => c.estado === "pendiente").map((c) => ({ valor: c.valor, creado_en: c.creado_en })),
      resumen: resumen(pp, cc, +p.gestion_pct, +p.iva_pct),
      costoAprobado: p.costo_aprobado === null ? null : +p.costo_aprobado,
      detallePartidas: (() => {
        const real = realPorPartida(cc);
        return pp.map((x) => ({ concepto: x.concepto, tope: x.tope_costo === null ? null : +x.tope_costo, costo: totalCosto(x), real: real.get(x.id) ?? 0, cotizado: x.fuente_costo === "cotizado" }));
      })(),
    };
  });
}

export async function categorias(): Promise<{ id: number; nombre: string; cuenta_contable: string | null }[]> {
  const { data } = await supabaseAdmin().from("categoria_proveedor").select("id, nombre, cuenta_contable").order("nombre");
  return data ?? [];
}
