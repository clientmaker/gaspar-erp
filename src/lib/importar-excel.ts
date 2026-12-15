// Lee el Excel de presupuesto que Gaspar usa hoy (hoja PRESUPUESTO) y lo convierte en partidas y costos reales.
// Columnas: B cantidad · C días · D concepto · E descripción · F valor unitario (cliente) · K costo unitario
// (Gaspar) · Q proveedor real · R valor real. Encabezado: B5/C5 cliente, B6/C6 proyecto, B7/C7 fecha, E5/F5 gestión.
import ExcelJS from "exceljs";

export type PartidaImportada = {
  seccion: string;
  concepto: string;
  descripcion: string | null;
  cantidad: number;
  dias: number;
  valor_unitario: number;
  costo_unitario: number;
  proveedor: string | null;
  orden: number;
  costosReales: { proveedor: string; valor: number }[];
};

export type PresupuestoImportado = {
  cliente: string | null;
  proyecto: string | null;
  fecha: string | null;
  gestionPct: number | null;
  partidas: PartidaImportada[];
};

type Celda = ExcelJS.CellValue;

function valor(c: Celda): string | number | Date | null {
  if (c == null) return null;
  if (typeof c === "object") {
    if (c instanceof Date) return c;
    if ("result" in c) return valor((c as { result?: Celda }).result ?? null);
    if ("richText" in c) return (c as ExcelJS.CellRichTextValue).richText.map((t) => t.text).join("");
    if ("text" in c) return String((c as { text: unknown }).text);
    if ("error" in c) return null;
    return null;
  }
  return c as string | number;
}

const texto = (c: Celda) => {
  const v = valor(c);
  if (v == null) return "";
  return (v instanceof Date ? v.toISOString().slice(0, 10) : String(v)).replace(/\s+/g, " ").trim();
};

const numero = (c: Celda): number | null => {
  const v = valor(c);
  if (typeof v === "number") return v;
  if (typeof v === "string" && v.trim() && !Number.isNaN(Number(v.replace(/[$.\s]/g, "").replace(",", ".")))) {
    return Number(v.replace(/[$.\s]/g, "").replace(",", "."));
  }
  return null;
};

export async function importarPresupuesto(archivo: ArrayBuffer | Buffer): Promise<PresupuestoImportado> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(archivo as ArrayBuffer);
  const ws = wb.worksheets.find((w) => w.name.trim().toUpperCase() === "PRESUPUESTO") ?? wb.worksheets[0];
  if (!ws) throw new Error("El archivo no tiene hojas.");

  const celda = (fila: number, col: string) => ws.getCell(`${col}${fila}`).value;
  const r: PresupuestoImportado = { cliente: null, proyecto: null, fecha: null, gestionPct: null, partidas: [] };

  let seccion = "";
  let principal = "";
  let ultima: PartidaImportada | null = null;

  for (let f = 1; f <= ws.rowCount; f++) {
    const b = texto(celda(f, "B"));
    const bNum = numero(celda(f, "B"));
    const bLower = b.toLowerCase();

    if (bLower === "cliente") r.cliente = texto(celda(f, "C")) || null;
    if (bLower === "proyecto") r.proyecto = texto(celda(f, "C")) || null;
    if (bLower === "fecha") {
      const v = valor(celda(f, "C"));
      r.fecha = v instanceof Date ? v.toISOString().slice(0, 10) : null;
    }
    if (texto(celda(f, "E")).toLowerCase() === "gestión") r.gestionPct = numero(celda(f, "F"));
    if (bLower.startsWith("subtotal general")) break;
    if (bLower === "cantidad" || bLower === "subtotal" || bLower === "subtotal general") continue;

    // Encabezado de sección: texto en B, sin número. Es principal si la fila siguiente trae "Cantidad".
    if (b && bNum === null && !["cliente", "proyecto", "fecha", "gaspar"].includes(bLower) && !bLower.startsWith("parte ")) {
      if (texto(celda(f + 1, "B")).toLowerCase() === "cantidad") {
        principal = b;
        seccion = b;
      } else if (principal) {
        seccion = `${principal} · ${b}`;
      }
      continue;
    }

    if (bNum !== null && seccion) {
      const descripcion = texto(celda(f, "E")) || null;
      const concepto = texto(celda(f, "D")) || seccion.split(" · ").at(-1) || (descripcion ?? "").slice(0, 60);
      const proveedor = texto(celda(f, "Q")) || null;
      const real = numero(celda(f, "R"));
      ultima = {
        seccion,
        concepto,
        descripcion,
        cantidad: bNum,
        dias: numero(celda(f, "C")) ?? 1,
        valor_unitario: numero(celda(f, "F")) ?? 0,
        costo_unitario: numero(celda(f, "K")) ?? 0,
        proveedor,
        orden: r.partidas.length,
        costosReales: proveedor && real ? [{ proveedor, valor: real }] : [],
      };
      r.partidas.push(ultima);
      continue;
    }

    // Fila sin cantidad con otro pago real de la partida anterior (ej. dos empleados en un mismo concepto).
    const qExtra = texto(celda(f, "Q"));
    const rExtra = numero(celda(f, "R"));
    if (!b && ultima && qExtra && rExtra) ultima.costosReales.push({ proveedor: qExtra, valor: rExtra });
  }
  return r;
}
