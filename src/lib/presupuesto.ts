// Cálculos del presupuesto de un proyecto, con las mismas fórmulas del Excel de Gaspar.
// Sin dependencias del servidor: se usan en pantallas, en el agente nocturno y en las pruebas.

export type PartidaCalculo = {
  id?: string;
  cantidad: number;
  dias: number;
  valor_unitario: number;   // precio al cliente
  costo_unitario: number;   // costo para Gaspar
};

export type CostoCalculo = {
  partida_id?: string | null;
  valor: number;
  estado: "pendiente" | "aprobado" | "rechazado";
};

const n = (x: unknown) => (typeof x === "number" ? x : Number(x ?? 0)) || 0;
const redondear = (x: number) => Math.round(x * 100) / 100;

export const totalCliente = (p: PartidaCalculo) => redondear(n(p.cantidad) * n(p.dias) * n(p.valor_unitario));
export const totalCosto = (p: PartidaCalculo) => redondear(n(p.cantidad) * n(p.dias) * n(p.costo_unitario));

export type Resumen = {
  subtotal: number;              // suma de partidas al cliente
  comision: number;              // gestión sobre el subtotal
  subtotalSinIva: number;        // valor a facturar
  iva: number;
  total: number;
  costoPresupuestado: number;
  utilidadPresupuestada: number;
  margenPresupuestado: number;   // 0..1 sobre el valor a facturar
  costoReal: number;             // costos aprobados
  costoPendiente: number;        // legalizaciones por revisar
  utilidadReal: number;
  margenReal: number;
  ejecucion: number;             // costo real / costo presupuestado
};

export function resumen(partidas: PartidaCalculo[], costos: CostoCalculo[], gestionPct: number, ivaPct: number): Resumen {
  const subtotal = redondear(partidas.reduce((s, p) => s + totalCliente(p), 0));
  const comision = redondear(subtotal * n(gestionPct));
  const subtotalSinIva = redondear(subtotal + comision);
  const iva = redondear(subtotalSinIva * n(ivaPct));
  const costoPresupuestado = redondear(partidas.reduce((s, p) => s + totalCosto(p), 0));
  const costoReal = redondear(costos.filter((c) => c.estado === "aprobado").reduce((s, c) => s + n(c.valor), 0));
  const costoPendiente = redondear(costos.filter((c) => c.estado === "pendiente").reduce((s, c) => s + n(c.valor), 0));
  const utilidadPresupuestada = redondear(subtotalSinIva - costoPresupuestado);
  const utilidadReal = redondear(subtotalSinIva - costoReal);
  return {
    subtotal,
    comision,
    subtotalSinIva,
    iva,
    total: redondear(subtotalSinIva + iva),
    costoPresupuestado,
    utilidadPresupuestada,
    margenPresupuestado: subtotalSinIva ? utilidadPresupuestada / subtotalSinIva : 0,
    costoReal,
    costoPendiente,
    utilidadReal,
    margenReal: subtotalSinIva ? utilidadReal / subtotalSinIva : 0,
    ejecucion: costoPresupuestado ? costoReal / costoPresupuestado : 0,
  };
}

// Costo real aprobado por partida (la "optimización" del Excel = presupuestado − real).
export function realPorPartida(costos: CostoCalculo[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const c of costos) {
    if (c.estado !== "aprobado" || !c.partida_id) continue;
    m.set(c.partida_id, redondear((m.get(c.partida_id) ?? 0) + n(c.valor)));
  }
  return m;
}

// Tolerancia de sobrecosto: un exceso se tolera si cabe en el porcentaje o en el valor configurado (lo que sea más amplio).
export type Tolerancia = { pct: number; valor: number };

export type Sobrecosto = {
  tope: number;
  total: number;      // costo con el nuevo gasto
  exceso: number;     // total − tope (0 si no pasa)
  pct: number;        // exceso / tope
  tolerado: boolean;  // pasa el tope pero dentro de la tolerancia
  requiereAprobacion: boolean;
};

export function evaluarSobrecosto(tope: number, total: number, t: Tolerancia): Sobrecosto {
  const exceso = redondear(Math.max(0, n(total) - n(tope)));
  const permitido = Math.max(n(tope) * n(t.pct), n(t.valor));
  const pct = n(tope) > 0 ? exceso / n(tope) : exceso > 0 ? 1 : 0;
  const requiereAprobacion = exceso > 0 && exceso > permitido;
  return { tope: n(tope), total: redondear(n(total)), exceso, pct, tolerado: exceso > 0 && !requiereAprobacion, requiereAprobacion };
}

// Partidas que se venden al cliente y todavía no tienen costo: bloquean el paso a producción.
export const partidasSinCosto = <T extends PartidaCalculo>(partidas: T[]) =>
  partidas.filter((p) => totalCliente(p) > 0 && totalCosto(p) <= 0);

// Cruce de una orden de compra con las facturas de sus partidas. El saldo de una orden emitida es la provisión de costo.
export type CruceOrden = { valor: number; facturado: number; porRevisar: number; saldo: number; exceso: number };

export function cruceOrden(items: { partida_id: string | null; valor_total: number }[], costos: CostoCalculo[]): CruceOrden {
  const partidas = new Set(items.map((i) => i.partida_id).filter(Boolean));
  const deLaOrden = costos.filter((c) => c.partida_id && partidas.has(c.partida_id));
  const valor = redondear(items.reduce((s, i) => s + n(i.valor_total), 0));
  const facturado = redondear(deLaOrden.filter((c) => c.estado === "aprobado").reduce((s, c) => s + n(c.valor), 0));
  const porRevisar = redondear(deLaOrden.filter((c) => c.estado === "pendiente").reduce((s, c) => s + n(c.valor), 0));
  return { valor, facturado, porRevisar, saldo: redondear(Math.max(0, valor - facturado)), exceso: redondear(Math.max(0, facturado - valor)) };
}

// Agrupa las partidas con costo por proveedor para armar una orden por cada uno.
export function agruparPorProveedor<T extends PartidaCalculo & { proveedor: string | null }>(partidas: T[]): { proveedor: string; partidas: T[] }[] {
  const grupos = new Map<string, { proveedor: string; partidas: T[] }>();
  for (const p of partidas) {
    const nombre = (p.proveedor ?? "").trim();
    if (!nombre || totalCosto(p) <= 0) continue;
    const clave = nombre.toLocaleLowerCase("es");
    if (!grupos.has(clave)) grupos.set(clave, { proveedor: nombre, partidas: [] });
    grupos.get(clave)!.partidas.push(p);
  }
  return [...grupos.values()];
}

// Comisión por referencia de cliente, como en el real cumplido del Excel de Gaspar:
// un % sobre el ingreso neto (valor a facturar − costo real), sin las partidas excluidas
// (cada una resta su venta menos su costo real). Entra como costo del proyecto.
export function comisionReferido(p: {
  activa: boolean; pct: number; subtotalSinIva: number; costoReal: number; excluidas: { venta: number; real: number }[];
}): { base: number; valor: number } {
  if (!p.activa || !(p.pct > 0)) return { base: 0, valor: 0 };
  const base = redondear(p.subtotalSinIva - p.costoReal - p.excluidas.reduce((s, x) => s + x.venta - x.real, 0));
  return { base, valor: redondear(Math.max(0, base) * p.pct) };
}
