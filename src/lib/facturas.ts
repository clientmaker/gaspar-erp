import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";
import type { FacturaCalculo } from "@/lib/ingresos";

export type FacturaCliente = FacturaCalculo & {
  id: string; proyecto_id: string; concepto: string; numero: string | null; fecha: string | null; notas: string | null;
  solicitada_en: string; solicitante: string | null;
  pagos: { id: string; fecha: string; valor: number; retenciones: number; referencia: string | null }[];
};

export const TIPOS_FACTURA = { anticipo: "Anticipo", factura: "Factura", nota_credito: "Nota crédito" } as const;

export async function facturasCliente(filtro: { proyectoId?: string } = {}): Promise<FacturaCliente[]> {
  let q = supabaseAdmin()
    .from("factura_cliente")
    .select("*, solicitante:usuario!factura_cliente_solicitada_por_fkey(nombre), pago_cliente(id, fecha, valor, retenciones, referencia)")
    .order("solicitada_en");
  if (filtro.proyectoId) q = q.eq("proyecto_id", filtro.proyectoId);
  const { data } = await q;
  return (data ?? []).map((f) => ({
    id: f.id, proyecto_id: f.proyecto_id, tipo: f.tipo, estado: f.estado, concepto: f.concepto, valor: +f.valor, iva_pct: +f.iva_pct,
    numero: f.numero, fecha: f.fecha, vence: f.vence, notas: f.notas, solicitada_en: f.solicitada_en,
    solicitante: (f.solicitante as unknown as { nombre: string } | null)?.nombre ?? null,
    pagos: ((f.pago_cliente ?? []) as { id: string; fecha: string; valor: number; retenciones: number; referencia: string | null }[])
      .map((p) => ({ ...p, valor: +p.valor, retenciones: +p.retenciones }))
      .sort((a, b) => a.fecha.localeCompare(b.fecha)),
  }));
}
