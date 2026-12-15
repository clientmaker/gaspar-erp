import ExcelJS from "exceljs";
import { conPermiso, error, json } from "@/lib/api";
import { proyectosConResumen } from "@/lib/datos";
import { facturasCliente } from "@/lib/facturas";
import { env } from "@/lib/env";
import { pedirJson } from "@/lib/ia/llamar";
import { conciliar, detectarColumnas, leerMovimientos, soloAuxiliares, type Celda, type Columnas } from "@/lib/conciliacion";

export const maxDuration = 60;

function valorCelda(v: ExcelJS.CellValue): Celda {
  if (v === null || v === undefined) return null;
  if (typeof v === "number" || typeof v === "string") return v;
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "object") {
    if ("result" in v) return valorCelda(v.result as ExcelJS.CellValue);
    if ("richText" in v) return v.richText.map((t) => t.text).join("");
    if ("text" in v) return String(v.text);
  }
  return String(v);
}

function leerCsv(texto: string): Celda[][] {
  const lineas = texto.replace(/^﻿/, "").split(/\r?\n/).filter((l) => l.trim());
  const muestra = lineas.slice(0, 10).join("\n");
  const sep = (muestra.match(/;/g)?.length ?? 0) > (muestra.match(/,/g)?.length ?? 0) ? ";" : muestra.includes("\t") ? "\t" : ",";
  return lineas.map((l) => {
    const out: string[] = []; let cur = ""; let q = false;
    for (const ch of l) {
      if (ch === '"') q = !q;
      else if (ch === sep && !q) { out.push(cur); cur = ""; }
      else cur += ch;
    }
    out.push(cur);
    return out.map((x) => x.trim());
  });
}

// Si el encabezado no se reconoce, el modelo propone qué columna es cuál. Solo ve las primeras filas.
async function columnasConIa(filas: Celda[][]): Promise<{ fila: number; columnas: Columnas } | null> {
  const muestra = filas.slice(0, 20).map((r, i) => `${i}: ${r.map((c, j) => `[${j}] ${c ?? ""}`).join(" | ")}`).join("\n");
  const n = { type: ["integer", "null"] };
  const r = await pedirJson<{ fila: number | null; centro: number | null; cuenta: number | null; debito: number | null; credito: number | null; valor: number | null }>({
    canal: "conciliacion",
    modelo: env.modeloChat,
    instrucciones: `Recibes las primeras filas de un reporte contable colombiano exportado a Excel (movimientos o saldos por centro de costo).
Indica el número de la fila de encabezado y el índice (el número entre corchetes) de cada columna: centro de costo, cuenta contable (código PUC),
débito, crédito y valor o saldo. Si una columna no existe, null. Si no es un reporte contable, todo null.`,
    contenido: [{ type: "input_text", text: muestra }],
    nombreEsquema: "columnas_reporte",
    esquema: { type: "object", additionalProperties: false, required: ["fila", "centro", "cuenta", "debito", "credito", "valor"], properties: { fila: n, centro: n, cuenta: n, debito: n, credito: n, valor: n } },
  });
  if (r.fila === null || r.cuenta === null || ((r.debito === null || r.credito === null) && r.valor === null)) return null;
  return { fila: r.fila, columnas: { centro: r.centro, cuenta: r.cuenta, debito: r.debito, credito: r.credito, valor: r.valor } };
}

// Recibe el reporte por centro de costo y lo compara con lo facturado y los costos aprobados de cada proyecto.
// No guarda el archivo: el resultado se calcula y se muestra.
export async function POST(req: Request) {
  return conPermiso("exportarSiigo", async () => {
    const f = await req.formData();
    const archivo = f.get("archivo");
    if (!(archivo instanceof File) || archivo.size === 0) return error("Adjunta el reporte en Excel o CSV.");
    if (archivo.size > 20 * 1024 * 1024) return error("El archivo pesa más de 20 MB.");
    const nombre = archivo.name.toLowerCase();
    let filas: Celda[][];
    if (nombre.endsWith(".xlsx")) {
      const wb = new ExcelJS.Workbook();
      try { await wb.xlsx.load(Buffer.from(await archivo.arrayBuffer()) as unknown as ArrayBuffer); } catch { return error("No pudimos abrir el Excel. Guárdalo como .xlsx o expórtalo en CSV."); }
      const hoja = wb.worksheets[0];
      filas = [];
      hoja?.eachRow({ includeEmpty: false }, (r) => {
        const vals = (r.values as ExcelJS.CellValue[]).slice(1);
        filas.push(vals.map(valorCelda));
      });
    } else if (nombre.endsWith(".csv") || nombre.endsWith(".txt")) {
      filas = leerCsv(await archivo.text());
    } else return error("El reporte debe venir en .xlsx o .csv. Si tienes .xls, ábrelo y guárdalo como .xlsx.");
    if (filas.length < 2) return error("El archivo no tiene filas.");

    let d = detectarColumnas(filas);
    let conIa = false;
    if (!d) {
      try { d = await columnasConIa(filas); conIa = !!d; } catch { d = null; }
    }
    if (!d) return error("No encontramos las columnas de cuenta contable y débito/crédito (o valor). Revisa que sea el reporte de movimientos por centro de costo.");

    const proyectos = await proyectosConResumen();
    const centros = proyectos.map((p) => p.centro_costo).filter((x): x is string => !!x);
    const movs = leerMovimientos(soloAuxiliares(filas, d.fila, d.columnas), d.fila, d.columnas, centros);
    if (!movs.length) return error("Leímos el archivo, pero no encontramos movimientos de ingresos (4), gastos (5) o costos (6 y 7) con centro de costo.");

    const facturas = await facturasCliente();
    const facturado = new Map<string, number>();
    for (const x of facturas.filter((x) => x.estado === "emitida")) facturado.set(x.proyecto_id, (facturado.get(x.proyecto_id) ?? 0) + (x.tipo === "nota_credito" ? -1 : 1) * x.valor);
    const r = conciliar(movs, proyectos.map((p) => ({
      id: p.id, nombre: p.nombre, codigo: p.codigo, centro_costo: p.centro_costo, facturado: facturado.get(p.id) ?? 0, costo: p.resumen.costoReal,
    })));
    return json({ ...r, movimientos: movs.length, conIa, sinCentro: proyectos.filter((p) => !p.centro_costo && !["borrador", "propuesta", "perdido"].includes(p.estado)).map((p) => p.nombre) });
  });
}
