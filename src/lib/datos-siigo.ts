import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";
import type { ConfigSiigo, CostoExportable } from "@/lib/siigo";

// Costos aprobados que aún no se han exportado, con los datos contables que pide Siigo.
export async function costosExportables(): Promise<(CostoExportable & { proyecto: string; proveedor: string | null })[]> {
  const { data } = await supabaseAdmin()
    .from("costo")
    .select("id, origen, fecha, concepto, documento, nit, valor, proveedor, categoria:categoria_proveedor(cuenta_contable), proyecto(codigo, centro_costo, nombre), registrador:usuario!costo_registrado_por_fkey(documento)")
    .eq("estado", "aprobado")
    .is("exportacion_id", null)
    .order("fecha");
  return (data ?? []).map((c) => {
    const cat = c.categoria as unknown as { cuenta_contable: string | null } | null;
    const p = c.proyecto as unknown as { codigo: string | null; centro_costo: string | null; nombre: string };
    const reg = c.registrador as unknown as { documento: string | null } | null;
    return {
      id: c.id, origen: c.origen, fecha: c.fecha, concepto: c.concepto, documento: c.documento, nit: c.nit, valor: +c.valor,
      cuenta_costo: cat?.cuenta_contable ?? null, centro_costo: p?.centro_costo ?? null, codigo_proyecto: p?.codigo ?? null,
      documento_empleado: reg?.documento ?? null, proyecto: p?.codigo ? `${p.codigo} ${p.nombre}` : p?.nombre ?? "", proveedor: c.proveedor,
    };
  });
}

export async function configSiigo(): Promise<ConfigSiigo> {
  const { data } = await supabaseAdmin().from("config_siigo").select("origen, tipo_comprobante, cuenta_contrapartida");
  return Object.fromEntries((data ?? []).map((c) => [c.origen, { tipo_comprobante: c.tipo_comprobante, cuenta_contrapartida: c.cuenta_contrapartida }]));
}
