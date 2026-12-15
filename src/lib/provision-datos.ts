import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { proyectosConResumen } from "@/lib/datos";
import { facturasCliente } from "@/lib/facturas";
import { provisionIngreso, type Provision } from "@/lib/provision";

export type FilaProvision = Provision & {
  proyecto_id: string; codigo: string | null; centro_costo: string | null; nombre: string; cliente: string | null; estado: string;
  anterior: number | null; enviado: { en: string; por: string | null; provision: number; reclasificar: number } | null;
};

export const periodoActual = (hoy: string) => hoy.slice(0, 7);

// Periodo anterior a uno dado (AAAA-MM).
export function periodoAnterior(periodo: string): string {
  const [a, m] = periodo.split("-").map(Number);
  return new Date(Date.UTC(a, m - 2, 1)).toISOString().slice(0, 7);
}

// Proyectos en ejecución (en producción o por cerrar) con su provisión de ingreso para el periodo.
export async function datosProvision(periodo: string): Promise<FilaProvision[]> {
  const sb = supabaseAdmin();
  const [proyectos, facturas, { data: guardadas }] = await Promise.all([
    proyectosConResumen(), facturasCliente(),
    sb.from("provision_ingreso").select("periodo, proyecto_id, provision, reclasificar, enviado_en, quien:usuario!provision_ingreso_enviado_por_fkey(nombre)").in("periodo", [periodo, periodoAnterior(periodo)]),
  ]);
  const emitidas = facturas.filter((f) => f.estado === "emitida");
  return proyectos
    .filter((p) => p.estado === "aprobado" || p.estado === "ejecutado")
    .map((p) => {
      const fs = emitidas.filter((f) => f.proyecto_id === p.id);
      const facturado = fs.filter((f) => f.tipo !== "anticipo").reduce((s, f) => s + (f.tipo === "nota_credito" ? -1 : 1) * f.valor, 0);
      const anticipos = fs.filter((f) => f.tipo === "anticipo").reduce((s, f) => s + f.valor, 0);
      const actual = (guardadas ?? []).find((g) => g.proyecto_id === p.id && g.periodo === periodo);
      const previa = (guardadas ?? []).find((g) => g.proyecto_id === p.id && g.periodo !== periodo);
      return {
        ...provisionIngreso({ costo: p.resumen.costoReal, facturado, anticipos }),
        proyecto_id: p.id, codigo: p.codigo, centro_costo: p.centro_costo, nombre: p.nombre, cliente: p.cliente, estado: p.estado,
        anterior: previa ? +previa.provision : null,
        enviado: actual ? { en: actual.enviado_en, por: (actual.quien as unknown as { nombre: string } | null)?.nombre ?? null, provision: +actual.provision, reclasificar: +actual.reclasificar } : null,
      };
    })
    .sort((a, b) => (a.codigo ?? "").localeCompare(b.codigo ?? ""));
}
