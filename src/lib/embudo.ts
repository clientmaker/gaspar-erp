// Embudo comercial y flujo de caja esperado. Funciones puras.
import { saldoFactura, type FacturaCalculo } from "./ingresos.ts";

export type ProyectoEmbudo = {
  estado: string; comercial: string | null; valor: number; utilidad: number;
  creado_en: string; presentado_en: string | null; aprobado_en: string | null; perdido_en: string | null; motivo_perdida: string | null;
};
export type FilaComercial = {
  comercial: string; presentadas: number; abiertas: number; ganadas: number; perdidas: number; tasa: number | null;
  valorGanado: number; valorAbierto: number; diasDecision: number | null;
};
export type Mes = { mes: string; presentado: number; ganado: number; utilidad: number };

export const GANADO = new Set(["aprobado", "ejecutado", "cerrado"]);
const DIA = 86_400_000;

// Mes (AAAA-MM) en hora de Bogotá.
export const mesDe = (iso: string) => new Date(new Date(iso).getTime() - 5 * 3_600_000).toISOString().slice(0, 7);
// Fecha en que se ganó: la de aprobación; los proyectos viejos sin ella usan la de presentación o creación.
export const ganadoEn = (p: ProyectoEmbudo) => p.aprobado_en ?? p.presentado_en ?? p.creado_en;

export function ultimosMeses(hoy: string, n: number): string[] {
  const [a, m] = hoy.slice(0, 7).split("-").map(Number);
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(Date.UTC(a, m - 1 - (n - 1 - i), 1));
    return d.toISOString().slice(0, 7);
  });
}

function dias(desde: string | null, hasta: string | null): number | null {
  if (!desde || !hasta) return null;
  const d = (new Date(hasta).getTime() - new Date(desde).getTime()) / DIA;
  return d >= 0 ? d : null;
}

export function porComercial(ps: ProyectoEmbudo[]): FilaComercial[] {
  const m = new Map<string, FilaComercial & { _dias: number[] }>();
  for (const p of ps) {
    if (p.estado === "borrador") continue;
    const k = p.comercial ?? "Sin ejecutivo de cuenta";
    const f = m.get(k) ?? { comercial: k, presentadas: 0, abiertas: 0, ganadas: 0, perdidas: 0, tasa: null, valorGanado: 0, valorAbierto: 0, diasDecision: null, _dias: [] };
    f.presentadas++;
    if (GANADO.has(p.estado)) {
      f.ganadas++;
      f.valorGanado += p.valor;
      const d = dias(p.presentado_en, p.aprobado_en);
      if (d !== null) f._dias.push(d);
    } else if (p.estado === "perdido") f.perdidas++;
    else { f.abiertas++; f.valorAbierto += p.valor; }
    m.set(k, f);
  }
  return [...m.values()]
    .map(({ _dias, ...f }) => ({
      ...f,
      tasa: f.ganadas + f.perdidas ? f.ganadas / (f.ganadas + f.perdidas) : null,
      diasDecision: _dias.length ? Math.round(_dias.reduce((s, d) => s + d, 0) / _dias.length) : null,
    }))
    .sort((a, b) => b.valorGanado - a.valorGanado || a.comercial.localeCompare(b.comercial));
}

export function porMes(ps: ProyectoEmbudo[], meses: string[]): Mes[] {
  const filas = new Map(meses.map((mes) => [mes, { mes, presentado: 0, ganado: 0, utilidad: 0 }]));
  for (const p of ps) {
    const pres = p.presentado_en && filas.get(mesDe(p.presentado_en));
    if (pres) pres.presentado += p.valor;
    if (GANADO.has(p.estado)) {
      const g = filas.get(mesDe(ganadoEn(p)));
      if (g) { g.ganado += p.valor; g.utilidad += p.utilidad; }
    }
  }
  return [...filas.values()];
}

export function motivosPerdida(ps: ProyectoEmbudo[]): { motivo: string; n: number; valor: number }[] {
  const m = new Map<string, { motivo: string; n: number; valor: number }>();
  for (const p of ps.filter((x) => x.estado === "perdido")) {
    const k = p.motivo_perdida ?? "Sin motivo registrado";
    const f = m.get(k) ?? { motivo: k, n: 0, valor: 0 };
    f.n++; f.valor += p.valor;
    m.set(k, f);
  }
  return [...m.values()].sort((a, b) => b.n - a.n || b.valor - a.valor);
}

// Lo que debería entrar a caja: saldos de facturas emitidas agrupados por mes de vencimiento.
// Lo vencido va aparte; lo que no tiene vencimiento queda como «sin fecha».
export function flujoEsperado(facturas: FacturaCalculo[], hoy: string, meses = 3): { clave: string; valor: number }[] {
  const lista = ultimosMeses(hoy, 1)[0];
  const futuros = Array.from({ length: meses }, (_, i) => {
    const [a, m] = lista.split("-").map(Number);
    return new Date(Date.UTC(a, m - 1 + i, 1)).toISOString().slice(0, 7);
  });
  const filas = new Map<string, number>([["vencido", 0], ...futuros.map((f) => [f, 0] as [string, number]), ["despues", 0], ["sin_fecha", 0]]);
  for (const f of facturas) {
    const s = saldoFactura(f);
    if (!s) continue;
    const k = !f.vence ? "sin_fecha" : f.vence < hoy ? "vencido" : filas.has(f.vence.slice(0, 7)) ? f.vence.slice(0, 7) : "despues";
    filas.set(k, (filas.get(k) ?? 0) + s);
  }
  return [...filas.entries()].map(([clave, valor]) => ({ clave, valor }));
}
