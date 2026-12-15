import ExcelJS from "exceljs";
import { NextResponse } from "next/server";
import { conPermiso, error } from "@/lib/api";
import { datosProvision } from "@/lib/provision-datos";

// Excel para contabilidad con el ingreso a provisionar, reclasificar o diferir de cada proyecto en ejecución.
export async function GET(req: Request) {
  return conPermiso("exportarSiigo", async () => {
    const periodo = new URL(req.url).searchParams.get("periodo") ?? "";
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(periodo)) return error("El periodo no es válido.");
    const filas = await datosProvision(periodo);
    const wb = new ExcelJS.Workbook();
    const h = wb.addWorksheet(`Cierre ${periodo}`);
    h.columns = [
      { header: "Código", key: "codigo", width: 16 }, { header: "Centro de costo", key: "cc", width: 14 },
      { header: "Proyecto", key: "nombre", width: 40 }, { header: "Cliente", key: "cliente", width: 26 },
      { header: "Costo acumulado", key: "costo", width: 18 }, { header: "Facturado como ingreso", key: "facturado", width: 20 },
      { header: "Anticipos facturados", key: "anticipos", width: 18 }, { header: "Reclasificar del anticipo", key: "reclasificar", width: 22 },
      { header: "Ingreso a provisionar (+) o diferir (−)", key: "provision", width: 30 },
    ];
    for (const f of filas) h.addRow({ codigo: f.codigo, cc: f.centro_costo, nombre: f.nombre, cliente: f.cliente, costo: f.costo, facturado: f.facturado, anticipos: f.anticipos, reclasificar: f.reclasificar, provision: f.provision });
    h.getRow(1).font = { bold: true };
    for (const k of ["costo", "facturado", "anticipos", "reclasificar", "provision"]) h.getColumn(k).numFmt = '#,##0;[Red]-#,##0';
    const buf = await wb.xlsx.writeBuffer();
    return new NextResponse(Buffer.from(buf), {
      headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="cierre-ingresos-${periodo}.xlsx"` },
    });
  });
}
