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

// Rango compacto de fechas: "18–20 dic 2026", "30 nov – 2 dic 2026" o fechas completas si cambia el año.
export function rango(ini: string | null | undefined, fin: string | null | undefined): string {
  if (!ini) return "—";
  if (!fin || fin === ini) return fecha(ini);
  const [a, b] = [ini, fin].map((v) => new Date(`${v}T12:00:00-05:00`));
  const parte = (d: Date, o: Intl.DateTimeFormatOptions) => d.toLocaleDateString("es-CO", { ...o, timeZone: ZONA_HORARIA }).replace(".", "");
  if (a.getFullYear() !== b.getFullYear()) return `${fecha(ini)} – ${fecha(fin)}`;
  const anio = b.getFullYear();
  if (a.getMonth() === b.getMonth()) return `${a.getDate()}–${parte(b, { day: "numeric", month: "short" })} ${anio}`;
  return `${parte(a, { day: "numeric", month: "short" })} – ${parte(b, { day: "numeric", month: "short" })} ${anio}`;
}
