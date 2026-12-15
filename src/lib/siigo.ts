// Exportación a Siigo Nube con el "Modelo de importación de comprobantes contables" que compartió Gaspar.
// Cada costo aprobado genera dos líneas: débito a la cuenta de costo de su categoría, con el centro de costo
// del proyecto, y crédito a la cuenta de contrapartida del origen (empleado, tarjeta o proveedor).
// Supuestos por validar con contabilidad: cuentas por categoría, contrapartidas e impuestos (hoy el valor va bruto).

export const COLUMNAS_SIIGO = [
  "Tipo de comprobante", "Consecutivo comprobante", "Fecha de elaboración ", "Sigla moneda", "Tasa de cambio",
  "Código cuenta contable", "Identificación tercero", "Sucursal", "Código producto", "Código de bodega", "Acción",
  "Cantidad producto", "Prefijo", "Consecutivo", "No. cuota", "Fecha vencimiento", "Código impuesto",
  "Código grupo activo fijo", "Código activo fijo", "Descripción", "Código centro/subcentro de costos", "Débito",
  "Crédito", "Observaciones", "Base gravable libro compras/ventas  ", "Base exenta libro compras/ventas", "Mes de cierre",
] as const;

export type CostoExportable = {
  id: string;
  origen: "factura" | "tarjeta" | "viatico" | "caja_menor";
  fecha: string;                 // YYYY-MM-DD
  concepto: string;
  documento: string | null;
  nit: string | null;
  valor: number;
  cuenta_costo: string | null;   // de la categoría del costo
  centro_costo: string | null;   // del proyecto
  codigo_proyecto: string | null;
  documento_empleado: string | null; // quien legalizó
};

export type ConfigSiigo = Record<string, { tipo_comprobante: string; cuenta_contrapartida: string | null }>;

export type FilaSiigo = (string | number | Date | null)[];

export type ResultadoSiigo = {
  filas: FilaSiigo[];
  incluidos: string[];
  errores: { id: string; motivo: string }[];
};

const soloDigitos = (s: string | null) => (s ?? "").split("-")[0].replace(/\D/g, "");

export function filasSiigo(costos: CostoExportable[], config: ConfigSiigo, consecutivos: Record<string, number>): ResultadoSiigo {
  const r: ResultadoSiigo = { filas: [], incluidos: [], errores: [] };
  for (const c of costos) {
    const cfg = config[c.origen];
    const motivos: string[] = [];
    if (!cfg) motivos.push("este tipo de gasto no está configurado (Configuración contable)");
    if (!c.cuenta_costo) motivos.push("falta la cuenta contable de la categoría (Configuración contable)");
    if (!c.centro_costo) motivos.push("falta el centro de costo del proyecto (Resumen del proyecto)");
    if (cfg && !cfg.cuenta_contrapartida) motivos.push("falta la cuenta de contrapartida (Configuración contable)");
    const terceroDebito = soloDigitos(c.nit);
    const terceroCredito = c.origen === "factura" ? terceroDebito : soloDigitos(c.documento_empleado);
    if (!terceroDebito) motivos.push("falta el NIT del proveedor");
    if (!terceroCredito) motivos.push(c.origen === "factura" ? "falta el NIT del proveedor" : "falta la cédula de quien legalizó (Usuarios)");
    const consecutivo = cfg ? consecutivos[cfg.tipo_comprobante] : undefined;
    if (cfg && !consecutivo) motivos.push(`falta el consecutivo del comprobante ${cfg.tipo_comprobante}`);
    if (motivos.length) {
      r.errores.push({ id: c.id, motivo: [...new Set(motivos)].join("; ") });
      continue;
    }
    const descripcion = [c.concepto, c.documento, c.codigo_proyecto ? `PPTO ${c.codigo_proyecto}` : null].filter(Boolean).join(" ").slice(0, 200);
    const fecha = new Date(`${c.fecha}T12:00:00Z`);
    const base = (cuenta: string, tercero: string, centro: string | null, debito: number | null, credito: number | null): FilaSiigo => [
      Number(cfg!.tipo_comprobante) || cfg!.tipo_comprobante, consecutivo!, fecha, "COP", null,
      Number(cuenta) || cuenta, Number(tercero) || tercero, null, null, null, null, null, null, null, null, null, null, null, null,
      descripcion, centro, debito, credito, null, null, null, "NO",
    ];
    r.filas.push(base(c.cuenta_costo!, terceroDebito, c.centro_costo, c.valor, null));
    r.filas.push(base(cfg!.cuenta_contrapartida!, terceroCredito, null, null, c.valor));
    r.incluidos.push(c.id);
  }
  return r;
}
