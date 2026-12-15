import ExcelJS from "exceljs";
import { conPermiso, error, leerJson } from "@/lib/api";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { COLUMNAS_SIIGO, filasSiigo } from "@/lib/siigo";
import { costosExportables, configSiigo } from "@/lib/datos-siigo";

// Genera el archivo para importar en Siigo y marca los costos incluidos como exportados.
export async function POST(req: Request) {
  return conPermiso("exportarSiigo", async (u) => {
    const { consecutivos = {}, ids } = await leerJson<{ consecutivos?: Record<string, number>; ids?: string[] }>(req);
    const costos = (await costosExportables()).filter((c) => !ids || ids.includes(c.id));
    if (!costos.length) return error("No hay costos aprobados pendientes de exportar.");
    const r = filasSiigo(costos, await configSiigo(), Object.fromEntries(Object.entries(consecutivos).map(([k, v]) => [k, Number(v)])));
    if (!r.filas.length) return error(`Ningún costo está listo para exportar. El primero que falla: ${r.errores[0]?.motivo ?? "faltan datos"}.`);

    const sb = supabaseAdmin();
    const { data: lote } = await sb.from("exportacion_siigo").insert({ filas: r.filas.length, creado_por: u.id, consecutivo: Object.values(consecutivos)[0] ?? null }).select("id").single();
    await sb.from("costo").update({ exportacion_id: lote!.id }).in("id", r.incluidos);

    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("Datos");
    ws.addRow([...COLUMNAS_SIIGO]);
    for (const f of r.filas) ws.addRow(f);
    ws.getColumn(3).numFmt = "dd/mm/yyyy";
    const buf = await wb.xlsx.writeBuffer();
    return new Response(buf, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="comprobantes-contables-${new Date().toISOString().slice(0, 10)}.xlsx"`,
        "X-Costos-Exportados": String(r.incluidos.length),
        "X-Costos-Con-Error": String(r.errores.length),
      },
    });
  });
}
