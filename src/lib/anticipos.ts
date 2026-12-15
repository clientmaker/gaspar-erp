// Saldo de un anticipo contra los gastos legalizados. Función pura.
export type GastoAnticipo = { valor: number; estado: "pendiente" | "aprobado" | "rechazado" };
export type SaldoAnticipo = { legalizado: number; enRevision: number; saldo: number; porReintegrar: number; aFavor: number };

export function saldoAnticipo(valor: number, gastos: GastoAnticipo[]): SaldoAnticipo {
  const legalizado = gastos.filter((g) => g.estado === "aprobado").reduce((s, g) => s + g.valor, 0);
  const enRevision = gastos.filter((g) => g.estado === "pendiente").reduce((s, g) => s + g.valor, 0);
  const saldo = Math.round((valor - legalizado - enRevision) * 100) / 100;
  return { legalizado, enRevision, saldo, porReintegrar: Math.max(0, saldo), aFavor: Math.max(0, -saldo) };
}

export const ESTADOS_ANTICIPO: Record<string, string> = {
  solicitado: "Por aprobar", aprobado: "Por entregar", entregado: "Por legalizar", legalizado: "Cerrado", rechazado: "Rechazado",
};
