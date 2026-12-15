import "server-only";
import { proyectosConResumen, type ProyectoFila } from "@/lib/datos";
import { analisisClientes, type FilaCliente } from "@/lib/analisis";
import { totalesHoras } from "@/lib/horas";

// Carga lo necesario para el análisis de clientes. Las horas y la satisfacción se suman cuando existan.
export async function datosAnalisis(): Promise<{ filas: FilaCliente[]; proyectos: ProyectoFila[] }> {
  const [proyectos, horas] = await Promise.all([proyectosConResumen(), totalesHoras()]);
  const filas = analisisClientes(proyectos.map((p) => ({
    cliente_id: p.cliente_id, cliente: p.cliente, estado: p.estado,
    ventas: p.resumen.subtotalSinIva, costoReal: p.resumen.costoReal, costoPresupuestado: p.resumen.costoPresupuestado,
  })), horas.porCliente);
  return { filas, proyectos };
}
