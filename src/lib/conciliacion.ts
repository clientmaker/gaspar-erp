// Conciliación del reporte contable por centro de costo contra lo registrado en el sistema. Funciones puras.
// El reporte llega como filas (de Excel o CSV). Se busca la fila de encabezado, se ubican las columnas
// y cada movimiento se clasifica por la clase de la cuenta del PUC: 4 ingresos, 5 gastos, 6 y 7 costos.
import { numero } from "./resultados.ts";

export type Celda = string | number | null;
export type Columnas = { centro: number | null; cuenta: number; debito: number | null; credito: number | null; valor: number | null };
export type Movimiento = { centro: string; clase: "ingreso" | "costo" | "gasto"; valor: number };

const norm = (s: Celda) => String(s ?? "").trim().toLocaleLowerCase("es").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ");
const num = (c: Celda) => (typeof c === "number" ? c : numero(String(c ?? "")));

const PISTAS = {
  centro: ["centro de costo", "centro costo", "centro de costos", "c. costo", "cc", "centro"],
  cuenta: ["cuenta contable", "codigo cuenta", "cuenta", "codigo contable", "codigo"],
  debito: ["debito", "debitos", "debe", "movimiento debito"],
  credito: ["credito", "creditos", "haber", "movimiento credito"],
  valor: ["valor", "saldo", "saldo final", "neto", "movimiento", "total"],
} as const;

function buscar(cab: string[], pistas: readonly string[]): number | null {
  for (const p of pistas) { const i = cab.findIndex((c) => c === p); if (i >= 0) return i; }
  for (const p of pistas.filter((x) => x.length > 3)) { const i = cab.findIndex((c) => c.startsWith(p)); if (i >= 0) return i; }
  return null;
}

// Busca el encabezado en las primeras filas: los reportes contables suelen traer títulos arriba.
export function detectarColumnas(filas: Celda[][]): { fila: number; columnas: Columnas } | null {
  for (let f = 0; f < Math.min(filas.length, 25); f++) {
    const cab = filas[f].map(norm);
    const cuenta = buscar(cab, PISTAS.cuenta);
    if (cuenta === null) continue;
    const debito = buscar(cab, PISTAS.debito), credito = buscar(cab, PISTAS.credito), valor = buscar(cab, PISTAS.valor);
    if ((debito === null || credito === null) && valor === null) continue;
    const centro = buscar(cab, PISTAS.centro);
    return { fila: f, columnas: { centro: centro === cuenta ? null : centro, cuenta, debito, credito, valor } };
  }
  return null;
}

const claseDe = (cuenta: string): Movimiento["clase"] | null => {
  const d = cuenta.replace(/\D/g, "")[0];
  return d === "4" ? "ingreso" : d === "5" ? "gasto" : d === "6" || d === "7" ? "costo" : null;
};

// Movimientos del reporte. Si no hay columna de centro de costo, se usa el último centro que apareció
// como título de bloque (una fila que solo trae el centro), como hacen algunos reportes por centro de costo.
export function leerMovimientos(filas: Celda[][], fila: number, c: Columnas, centros: string[]): Movimiento[] {
  const movs: Movimiento[] = [];
  let actual = "";
  for (const r of filas.slice(fila + 1)) {
    const cuenta = String(r[c.cuenta] ?? "").trim();
    const clase = claseDe(cuenta);
    if (c.centro === null && !clase) {
      const texto = r.map((x) => String(x ?? "")).join(" ");
      const hallado = centros.find((cc) => cc && texto.includes(cc));
      if (hallado) actual = hallado;
      continue;
    }
    if (!clase || !/^\d{4,}$/.test(cuenta.replace(/\D/g, "")) ) continue; // solo cuentas auxiliares, no subtotales de clase o grupo
    const centro = c.centro !== null ? String(r[c.centro] ?? "").trim() : actual;
    if (!centro) continue;
    let v: number;
    if (c.debito !== null && c.credito !== null) {
      const d = num(r[c.debito]) || 0, cr = num(r[c.credito]) || 0;
      v = clase === "ingreso" ? cr - d : d - cr;
    } else v = Math.abs(num(r[c.valor!]) || 0);
    if (v) movs.push({ centro, clase, valor: v });
  }
  return movs;
}

// Evita contar dos veces cuando el reporte trae la cuenta mayor y sus auxiliares: se queda con las de más dígitos.
export function soloAuxiliares(filas: Celda[][], fila: number, c: Columnas): Celda[][] {
  const cuentas = filas.slice(fila + 1).map((r) => String(r[c.cuenta] ?? "").replace(/\D/g, "")).filter(Boolean);
  const mayores = new Set(cuentas.filter((x) => cuentas.some((y) => y !== x && y.startsWith(x))));
  return [...filas.slice(0, fila + 1), ...filas.slice(fila + 1).filter((r) => !mayores.has(String(r[c.cuenta] ?? "").replace(/\D/g, "")))];
}

export type ProyectoConciliar = { id: string; nombre: string; codigo: string | null; centro_costo: string | null; facturado: number; costo: number };
export type FilaConciliacion = {
  id: string | null; nombre: string; centro: string;
  contableIngresos: number; sistemaIngresos: number; difIngresos: number;
  contableCostos: number; sistemaCostos: number; difCostos: number;
  gastos: number; cuadra: boolean;
};

const igualCentro = (a: string, b: string) => {
  const x = norm(a), y = norm(b);
  return x === y || x.startsWith(`${y} `) || x.startsWith(`${y}-`) || x.endsWith(` ${y}`);
};
const r2 = (n: number) => Math.round(n * 100) / 100;

// Tolerancia: diferencias de redondeo hasta $1.000 o 0,5 % se toman como cuadradas.
const cuadra = (a: number, b: number) => Math.abs(a - b) <= Math.max(1000, Math.abs(b) * 0.005);

export function conciliar(movs: Movimiento[], proyectos: ProyectoConciliar[]): { filas: FilaConciliacion[]; sinProyecto: { centro: string; valor: number }[] } {
  const conCentro = proyectos.filter((p) => p.centro_costo);
  const filas = new Map<string, FilaConciliacion>();
  const sueltos = new Map<string, number>();
  for (const m of movs) {
    const p = conCentro.find((x) => igualCentro(m.centro, x.centro_costo!));
    if (!p) { sueltos.set(m.centro, (sueltos.get(m.centro) ?? 0) + m.valor); continue; }
    const f = filas.get(p.id) ?? {
      id: p.id, nombre: p.codigo ? `${p.codigo} · ${p.nombre}` : p.nombre, centro: p.centro_costo!,
      contableIngresos: 0, sistemaIngresos: p.facturado, difIngresos: 0, contableCostos: 0, sistemaCostos: p.costo, difCostos: 0, gastos: 0, cuadra: true,
    };
    if (m.clase === "ingreso") f.contableIngresos += m.valor;
    else if (m.clase === "costo") f.contableCostos += m.valor;
    else f.gastos += m.valor;
    filas.set(p.id, f);
  }
  const lista = [...filas.values()].map((f) => {
    const contableIngresos = r2(f.contableIngresos), contableCostos = r2(f.contableCostos);
    return {
      ...f, contableIngresos, contableCostos, gastos: r2(f.gastos),
      difIngresos: r2(contableIngresos - f.sistemaIngresos), difCostos: r2(contableCostos - f.sistemaCostos),
      cuadra: cuadra(contableIngresos, f.sistemaIngresos) && cuadra(contableCostos, f.sistemaCostos),
    };
  });
  lista.sort((a, b) => Number(a.cuadra) - Number(b.cuadra) || Math.abs(b.difCostos) + Math.abs(b.difIngresos) - (Math.abs(a.difCostos) + Math.abs(a.difIngresos)));
  return { filas: lista, sinProyecto: [...sueltos.entries()].map(([centro, valor]) => ({ centro, valor: r2(valor) })).sort((a, b) => b.valor - a.valor) };
}
