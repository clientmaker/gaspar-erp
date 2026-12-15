// Lectura de CSV de resultados del evento. Función pura.
// Acepta dos formas: una tabla de indicadores (columnas indicador/nombre y valor) o una lista de registros
// (leads, visitas, escaneos), de la que solo se cuenta el número de filas: no se guardan datos personales.

export type CsvResultados =
  | { tipo: "indicadores"; filas: { nombre: string; valor: number; meta: number | null }[] }
  | { tipo: "registros"; total: number; columnas: string[] };

const limpiar = (s: string) => s.trim().replace(/^"|"$/g, "").trim();
const norm = (s: string) => limpiar(s).toLocaleLowerCase("es").normalize("NFD").replace(/[̀-ͯ]/g, "");
export const numero = (s: string) => {
  const t = limpiar(s).replace(/[\s$]/g, "");
  if (!t) return NaN;
  const coma = t.lastIndexOf(","), punto = t.lastIndexOf(".");
  if (coma >= 0 && punto >= 0) return Number(coma > punto ? t.replace(/\./g, "").replace(",", ".") : t.replace(/,/g, ""));
  // Un solo tipo de separador: si agrupa de a tres cifras, son miles (1.250 o 1,250); si no, decimales.
  if (/^-?\d{1,3}([.,]\d{3})+$/.test(t)) return Number(t.replace(/[.,]/g, ""));
  return Number(t.replace(",", "."));
};

export function leerCsv(texto: string): CsvResultados {
  const lineas = texto.replace(/^﻿/, "").split(/\r?\n/).filter((l) => l.trim());
  if (!lineas.length) return { tipo: "registros", total: 0, columnas: [] };
  const sep = (lineas[0].match(/;/g)?.length ?? 0) > (lineas[0].match(/,/g)?.length ?? 0) ? ";" : lineas[0].includes("\t") ? "\t" : ",";
  const cab = lineas[0].split(sep).map(norm);
  const iNombre = cab.findIndex((c) => ["indicador", "nombre", "metrica", "concepto"].includes(c));
  const iValor = cab.findIndex((c) => ["valor", "total", "cantidad", "resultado"].includes(c));
  const iMeta = cab.findIndex((c) => c === "meta" || c === "objetivo");
  if (iNombre >= 0 && iValor >= 0) {
    const filas = lineas.slice(1).map((l) => l.split(sep)).map((c) => ({
      nombre: limpiar(c[iNombre] ?? ""), valor: numero(c[iValor] ?? ""), meta: iMeta >= 0 && Number.isFinite(numero(c[iMeta] ?? "")) ? numero(c[iMeta]) : null,
    })).filter((f) => f.nombre && Number.isFinite(f.valor));
    return { tipo: "indicadores", filas };
  }
  return { tipo: "registros", total: lineas.length - 1, columnas: lineas[0].split(sep).map(limpiar) };
}

export const cumplimiento = (valor: number, meta: number | null) => (meta && meta > 0 ? valor / meta : null);

export const SUGERIDOS = ["Leads", "Visitas al stand", "Escaneos de QR", "Asistentes", "Muestras entregadas", "Interacciones en redes"];
