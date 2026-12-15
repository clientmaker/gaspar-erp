import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { proyectosConResumen, type ProyectoFila } from "@/lib/datos";
import { analisisClientes, type FilaCliente } from "@/lib/analisis";
import { totalesHoras } from "@/lib/horas";

// Carga lo necesario para el análisis de clientes. Las horas y la satisfacción se suman cuando existan.
export async function datosAnalisis(): Promise<{ filas: FilaCliente[]; proyectos: ProyectoFila[] }> {
  const [proyectos, horas, { data: encuestas }] = await Promise.all([
    proyectosConResumen(), totalesHoras(),
    supabaseAdmin().from("encuesta").select("proyecto_id, nota").not("nota", "is", null),
  ]);
  const clienteDe = new Map(proyectos.map((p) => [p.id, p.cliente_id]));
  const notas = new Map<string, number[]>();
  for (const e of encuestas ?? []) {
    const c = clienteDe.get(e.proyecto_id);
    if (c) notas.set(c, [...(notas.get(c) ?? []), e.nota as number]);
  }
  const filas = analisisClientes(proyectos.map((p) => ({
    cliente_id: p.cliente_id, cliente: p.cliente, estado: p.estado,
    ventas: p.resumen.subtotalSinIva, costoReal: p.resumen.costoReal, costoPresupuestado: p.resumen.costoPresupuestado,
  })), horas.porCliente, notas);
  return { filas, proyectos };
}
