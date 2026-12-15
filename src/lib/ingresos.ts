// Facturación al cliente, cartera y P&G del proyecto. Funciones puras.

export type FacturaCalculo = {
  tipo: "anticipo" | "factura" | "nota_credito";
  estado: "solicitada" | "emitida" | "anulada";
  valor: number; iva_pct: number; vence: string | null;
  pagos: { valor: number; retenciones: number }[];
};

const r2 = (n: number) => Math.round(n * 100) / 100;
const signo = (f: FacturaCalculo) => (f.tipo === "nota_credito" ? -1 : 1);

export const totalFactura = (f: Pick<FacturaCalculo, "valor" | "iva_pct">) => r2(f.valor * (1 + f.iva_pct));
export const pagadoFactura = (f: FacturaCalculo) => r2(f.pagos.reduce((s, p) => s + p.valor + p.retenciones, 0));
export const saldoFactura = (f: FacturaCalculo) => (f.estado !== "emitida" || f.tipo === "nota_credito" ? 0 : Math.max(0, r2(totalFactura(f) - pagadoFactura(f))));

export type Edad = "al_dia" | "1_30" | "31_60" | "61_90" | "mas_90";
export const EDADES: Record<Edad, string> = { al_dia: "Al día", "1_30": "1 a 30 días", "31_60": "31 a 60 días", "61_90": "61 a 90 días", mas_90: "Más de 90 días" };

export function diasVencida(vence: string | null, hoy: string): number {
  if (!vence) return 0;
  return Math.max(0, Math.round((Date.parse(hoy) - Date.parse(vence)) / 86_400_000));
}

export function edad(vence: string | null, hoy: string): Edad {
  const d = diasVencida(vence, hoy);
  return d === 0 ? "al_dia" : d <= 30 ? "1_30" : d <= 60 ? "31_60" : d <= 90 ? "61_90" : "mas_90";
}

export type Ingresos = {
  venta: number;            // valor a facturar sin IVA según el presupuesto
  facturado: number;        // emitido sin IVA (anticipos + facturas − notas crédito)
  porFacturar: number;      // venta − facturado
  solicitado: number;       // solicitudes pendientes de emitir, sin IVA
  recaudado: number;        // pagos recibidos, con IVA
  cartera: number;          // saldo por cobrar, con IVA
  vencida: number;          // parte de la cartera ya vencida
};

export function ingresos(venta: number, facturas: FacturaCalculo[], hoy: string): Ingresos {
  const emitidas = facturas.filter((f) => f.estado === "emitida");
  const facturado = r2(emitidas.reduce((s, f) => s + signo(f) * f.valor, 0));
  return {
    venta,
    facturado,
    porFacturar: Math.max(0, r2(venta - facturado)),
    solicitado: r2(facturas.filter((f) => f.estado === "solicitada").reduce((s, f) => s + signo(f) * f.valor, 0)),
    recaudado: r2(emitidas.reduce((s, f) => s + pagadoFactura(f), 0)),
    cartera: r2(emitidas.reduce((s, f) => s + saldoFactura(f), 0)),
    vencida: r2(emitidas.filter((f) => diasVencida(f.vence, hoy) > 0).reduce((s, f) => s + saldoFactura(f), 0)),
  };
}

export type PyG = {
  ingresos: number;         // facturado sin IVA; si aún no se factura todo, la venta presupuestada
  base: "facturado" | "presupuesto";
  costoReal: number;
  provisiones: number;      // saldos de órdenes emitidas sin factura
  comision: number;         // comisión por referencia de cliente, si aplica
  costoTotal: number;
  utilidad: number;
  margen: number;
  costoEquipo: number;      // horas del equipo valoradas; se muestra aparte
  utilidadDespuesEquipo: number;
};

export function pyg(p: { venta: number; facturado: number; costoReal: number; provisiones: number; costoEquipo?: number; comision?: number }): PyG {
  const base = p.facturado >= p.venta * 0.99 && p.facturado > 0 ? "facturado" : "presupuesto";
  const ing = base === "facturado" ? p.facturado : p.venta;
  const comision = p.comision ?? 0;
  const costoTotal = r2(p.costoReal + p.provisiones + comision);
  const utilidad = r2(ing - costoTotal);
  const eq = p.costoEquipo ?? 0;
  return { ingresos: ing, base, costoReal: p.costoReal, provisiones: p.provisiones, comision, costoTotal, utilidad, margen: ing ? utilidad / ing : 0, costoEquipo: eq, utilidadDespuesEquipo: r2(utilidad - eq) };
}
