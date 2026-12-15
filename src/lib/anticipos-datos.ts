import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { saldoAnticipo, type SaldoAnticipo } from "@/lib/anticipos";

export type Anticipo = {
  id: string; numero: number; usuario_id: string; persona: string; proyecto_id: string | null; proyecto: string | null;
  concepto: string; valor: number; estado: string; necesita_para: string | null; motivo_rechazo: string | null;
  tipo: string | null; aprobador_id: string | null; aprobador: string | null; validado: boolean;
  referencia_entrega: string | null; solicitado_en: string; entregado_en: string | null; legalizado_en: string | null;
  gastos: { id: string; fecha: string; concepto: string; valor: number; estado: "pendiente" | "aprobado" | "rechazado" }[];
  cuenta: SaldoAnticipo;
};

export async function anticipos(filtro: { usuarioId?: string; abiertos?: boolean } = {}): Promise<Anticipo[]> {
  let q = supabaseAdmin().from("anticipo")
    .select("*, persona:usuario!anticipo_usuario_id_fkey(nombre), aprobador:usuario!anticipo_aprobador_id_fkey(nombre), proyecto(nombre), costo(id, fecha, concepto, valor, estado)")
    .order("solicitado_en", { ascending: false });
  if (filtro.usuarioId) q = q.eq("usuario_id", filtro.usuarioId);
  if (filtro.abiertos) q = q.in("estado", ["solicitado", "aprobado", "entregado"]);
  const { data } = await q.limit(200);
  return (data ?? []).map((a) => {
    const gastos = ((a.costo ?? []) as Anticipo["gastos"]).map((g) => ({ ...g, valor: +g.valor }));
    return {
      id: a.id, numero: a.numero, usuario_id: a.usuario_id, persona: (a.persona as unknown as { nombre: string } | null)?.nombre ?? "—",
      proyecto_id: a.proyecto_id, proyecto: (a.proyecto as unknown as { nombre: string } | null)?.nombre ?? null,
      concepto: a.concepto, valor: +a.valor, estado: a.estado, necesita_para: a.necesita_para, motivo_rechazo: a.motivo_rechazo,
      tipo: a.tipo, aprobador_id: a.aprobador_id, aprobador: (a.aprobador as unknown as { nombre: string } | null)?.nombre ?? null, validado: !!a.validado_en,
      referencia_entrega: a.referencia_entrega, solicitado_en: a.solicitado_en, entregado_en: a.entregado_en, legalizado_en: a.legalizado_en,
      gastos, cuenta: saldoAnticipo(+a.valor, gastos),
    };
  });
}

export const codigoAnticipo = (n: number) => `ANT-${String(n).padStart(4, "0")}`;
