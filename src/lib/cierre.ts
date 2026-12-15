// Reglas del cierre del proyecto. Funciones puras.

export type RolCierre = "comercial" | "productor" | "controller";
export const ROLES_CIERRE: Record<RolCierre, string> = { comercial: "Ejecutivo de cuenta", productor: "Productor", controller: "Controlling" };
export type Aprobacion = { rol: RolCierre; usuario_id: string; nombre: string; fecha: string };

export type EntradaCierre = {
  costosPorRevisar: number;
  ordenesConSaldo: { codigo: string; decision: "provisionar" | "liberar" | null }[];
  porFacturar: number;
  solicitudesPorEmitir: number;
  aprobaciones: Aprobacion[];
  requeridas: RolCierre[];   // roles que deben firmar (comercial y productor solo si el proyecto los tiene)
};

export type Revision = { bloqueos: string[]; advertencias: string[] };

export function revisarCierre(e: EntradaCierre): Revision {
  const bloqueos: string[] = [];
  const advertencias: string[] = [];
  if (e.costosPorRevisar) bloqueos.push(`Hay ${e.costosPorRevisar === 1 ? "1 costo" : `${e.costosPorRevisar} costos`} por revisar.`);
  const sinDecidir = e.ordenesConSaldo.filter((o) => !o.decision).map((o) => o.codigo);
  if (sinDecidir.length) bloqueos.push(`Decide qué pasa con el saldo de ${sinDecidir.join(", ")}: provisionar o liberar.`);
  if (!e.aprobaciones.some((a) => a.rol === "controller")) bloqueos.push("Falta la aprobación del controller.");
  if (e.porFacturar > 1) advertencias.push("Queda valor vendido sin facturar.");
  if (e.solicitudesPorEmitir) advertencias.push(`Hay ${e.solicitudesPorEmitir === 1 ? "1 factura solicitada" : `${e.solicitudesPorEmitir} facturas solicitadas`} sin emitir.`);
  for (const r of e.requeridas) if (r !== "controller" && !e.aprobaciones.some((a) => a.rol === r)) advertencias.push(`Falta la aprobación del ${ROLES_CIERRE[r].toLowerCase()}.`);
  return { bloqueos, advertencias };
}
