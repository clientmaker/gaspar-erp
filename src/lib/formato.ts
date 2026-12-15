const ZONA_HORARIA = "America/Bogota";

const pesos = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });
export const cop = (v: number | null | undefined) => pesos.format(Number(v ?? 0));
export const pct = (v: number) => `${(v * 100).toFixed(1).replace(".", ",")} %`;

export function fecha(v: string | Date | null | undefined): string {
  if (!v) return "—";
  const d = typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T12:00:00-05:00`) : new Date(v);
  return d.toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric", timeZone: ZONA_HORARIA });
}

// Fecha de hoy en Bogotá como YYYY-MM-DD.
export function hoyBogota(d = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: ZONA_HORARIA }).format(d);
}

export const ESTADOS: Record<string, string> = {
  borrador: "En entrevista",
  propuesta: "Propuesta presentada",
  aprobado: "En producción",
  ejecutado: "Por cerrar",
  cerrado: "Cerrado",
  perdido: "Perdido",
};

export const ORIGENES: Record<string, string> = {
  factura: "Factura de proveedor",
  tarjeta: "Compra con tarjeta",
  viatico: "Viático",
  caja_menor: "Caja menor",
};
