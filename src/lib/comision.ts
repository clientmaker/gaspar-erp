import "server-only";
import { comisionReferido, realPorPartida, totalCliente, type CostoCalculo, type PartidaCalculo } from "@/lib/presupuesto";

// Comisión del proyecto a partir de sus datos ya cargados.
export function comisionProyecto(
  p: { comision_referido: boolean; comision_pct: number | string },
  partidas: (PartidaCalculo & { id: string; excluir_comision?: boolean })[],
  costos: CostoCalculo[], subtotalSinIva: number, costoReal: number,
) {
  const real = realPorPartida(costos);
  const excluidas = partidas.filter((x) => x.excluir_comision).map((x) => ({ venta: totalCliente(x), real: real.get(x.id) ?? 0 }));
  return { ...comisionReferido({ activa: p.comision_referido, pct: +p.comision_pct, subtotalSinIva, costoReal, excluidas }), pct: +p.comision_pct, activa: p.comision_referido };
}
