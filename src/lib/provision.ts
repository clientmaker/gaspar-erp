// Cierre mensual de Gaspar (día 28): mientras un proyecto está en ejecución, su utilidad debe quedar en cero
// en contabilidad. Se reconoce como ingreso lo mismo que se lleva de costo. Función pura.
//
// - Si el costo supera lo facturado como ingreso, la diferencia sale primero de los anticipos ya facturados
//   (reclasificación) y el resto se provisiona como ingreso.
// - Si lo facturado supera el costo, el exceso se difiere (provisión negativa).
export type Provision = { costo: number; facturado: number; anticipos: number; diferencia: number; reclasificar: number; provision: number };

const r2 = (n: number) => Math.round(n * 100) / 100;

export function provisionIngreso(p: { costo: number; facturado: number; anticipos: number }): Provision {
  const diferencia = r2(p.costo - p.facturado);
  if (diferencia <= 0) return { ...p, diferencia, reclasificar: 0, provision: diferencia };
  const reclasificar = r2(Math.min(Math.max(0, p.anticipos), diferencia));
  return { ...p, diferencia, reclasificar, provision: r2(diferencia - reclasificar) };
}
