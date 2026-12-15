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

// Tipos del formulario de anticipos de Gaspar. El cargo pasa a los gastos que se legalizan contra el anticipo.
export const TIPOS_ANTICIPO: Record<string, { texto: string; ayuda: string; cargo: "cliente" | "agencia" }> = {
  cargo_cliente: { texto: "Cargo cliente", ayuda: "Servicios del evento (producción, transporte, logística, talento) que asume el cliente. Se legaliza con factura del proveedor.", cargo: "cliente" },
  cargo_agencia: { texto: "Cargo agencia", ayuda: "Viaje del equipo de Gaspar (transporte, hospedaje, alimentación) que cubre la agencia. Se legaliza con factura del proveedor.", cargo: "agencia" },
  viaticos_cliente: { texto: "Viáticos cargo cliente", ayuda: "Alimentación del equipo durante el viaje, que cubre el cliente.", cargo: "cliente" },
  viaticos_agencia: { texto: "Viáticos cargo agencia", ayuda: "Alimentación del equipo que corre por cuenta de la agencia, sin facturársela al cliente.", cargo: "agencia" },
};
