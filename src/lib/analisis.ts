// Análisis de clientes: ventas, utilidad, tasa de cierre, pareto, horas y satisfacción.
// Funciones puras: reciben los datos ya cargados para poder probarlas sin base de datos.

export type ProyectoAnalisis = {
  cliente_id: string | null; cliente: string | null; estado: string;
  ventas: number; costoReal: number; costoPresupuestado: number;
};
export type FilaCliente = {
  cliente_id: string; cliente: string;
  ganados: number; enCurso: number; propuestas: number; perdidos: number; tasaCierre: number | null;
  ventas: number; utilidad: number; margen: number | null;
  participacion: number; acumulado: number; clase: "A" | "B" | "C";
  horas: number; costoHoras: number; utilidadNeta: number;
  nps: number | null; respuestas: number;
};

const GANADO = new Set(["aprobado", "ejecutado", "cerrado"]);

// Utilidad de un proyecto: la real si ya está cerrado o ejecutado con costos; si no, la presupuestada.
export function utilidadProyecto(p: ProyectoAnalisis): number {
  const costo = (p.estado === "cerrado" || p.estado === "ejecutado") && p.costoReal > 0 ? p.costoReal : Math.max(p.costoReal, p.costoPresupuestado);
  return p.ventas - costo;
}

// NPS clásico: % promotores (9-10) menos % detractores (0-6).
export function nps(notas: number[]): number | null {
  if (!notas.length) return null;
  const pro = notas.filter((n) => n >= 9).length;
  const det = notas.filter((n) => n <= 6).length;
  return Math.round(((pro - det) / notas.length) * 100);
}

export function analisisClientes(
  proyectos: ProyectoAnalisis[],
  horas: Map<string, { horas: number; costo: number }> = new Map(),
  notas: Map<string, number[]> = new Map(),
): FilaCliente[] {
  const m = new Map<string, FilaCliente>();
  for (const p of proyectos) {
    if (!p.cliente_id) continue;
    const f = m.get(p.cliente_id) ?? {
      cliente_id: p.cliente_id, cliente: p.cliente ?? "Sin nombre", ganados: 0, enCurso: 0, propuestas: 0, perdidos: 0, tasaCierre: null,
      ventas: 0, utilidad: 0, margen: null, participacion: 0, acumulado: 0, clase: "C" as const, horas: 0, costoHoras: 0, utilidadNeta: 0, nps: null, respuestas: 0,
    };
    if (GANADO.has(p.estado)) {
      f.ganados++;
      if (p.estado !== "cerrado") f.enCurso++;
      f.ventas += p.ventas;
      f.utilidad += utilidadProyecto(p);
    } else if (p.estado === "perdido") f.perdidos++;
    else f.propuestas++;
    m.set(p.cliente_id, f);
  }
  const filas = [...m.values()];
  const total = filas.reduce((s, f) => s + f.ventas, 0);
  filas.sort((a, b) => b.ventas - a.ventas || a.cliente.localeCompare(b.cliente));
  let acum = 0;
  for (const f of filas) {
    const decididos = f.ganados + f.perdidos;
    f.tasaCierre = decididos ? f.ganados / decididos : null;
    f.margen = f.ventas ? f.utilidad / f.ventas : null;
    f.participacion = total ? f.ventas / total : 0;
    const antes = acum;
    acum += f.participacion;
    f.acumulado = acum;
    // Clase A: los que suman el primer 80 % de las ventas; B hasta el 95 %; C el resto.
    f.clase = antes < 0.8 ? "A" : antes < 0.95 ? "B" : "C";
    const h = horas.get(f.cliente_id);
    f.horas = h?.horas ?? 0;
    f.costoHoras = h?.costo ?? 0;
    f.utilidadNeta = f.utilidad - f.costoHoras;
    const n = notas.get(f.cliente_id) ?? [];
    f.nps = nps(n);
    f.respuestas = n.length;
  }
  return filas;
}
