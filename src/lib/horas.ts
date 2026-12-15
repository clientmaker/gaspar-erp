import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const ACTIVIDADES: Record<string, string> = {
  comercial: "Comercial y propuesta",
  preproduccion: "Preproducción",
  produccion: "Producción y montaje",
  evento: "Operación del evento",
  cierre: "Cierre y legalización",
  administrativo: "Administrativo interno",
};

export type Totales = { horas: number; costo: number };
const sumar = (m: Map<string, Totales>, k: string, h: number, c: number) => {
  const t = m.get(k) ?? { horas: 0, costo: 0 };
  t.horas += h;
  t.costo += h * c;
  m.set(k, t);
};

// Horas y su costo por proyecto y por cliente (directas o a través de sus proyectos).
export async function totalesHoras(): Promise<{ porProyecto: Map<string, Totales>; porCliente: Map<string, Totales> }> {
  const sb = supabaseAdmin();
  const [{ data: horas }, { data: proyectos }] = await Promise.all([
    sb.from("registro_hora").select("proyecto_id, cliente_id, horas, costo_hora"),
    sb.from("proyecto").select("id, cliente_id"),
  ]);
  const clienteDe = new Map((proyectos ?? []).map((p) => [p.id, p.cliente_id as string | null]));
  const porProyecto = new Map<string, Totales>();
  const porCliente = new Map<string, Totales>();
  for (const h of horas ?? []) {
    const n = +h.horas, c = +h.costo_hora;
    if (h.proyecto_id) sumar(porProyecto, h.proyecto_id, n, c);
    const cli = h.cliente_id ?? (h.proyecto_id ? clienteDe.get(h.proyecto_id) : null);
    if (cli) sumar(porCliente, cli, n, c);
  }
  return { porProyecto, porCliente };
}

export async function horasProyecto(proyectoId: string): Promise<Totales & { personas: { nombre: string; horas: number; costo: number }[] }> {
  const { data } = await supabaseAdmin().from("registro_hora").select("horas, costo_hora, usuario(nombre)").eq("proyecto_id", proyectoId);
  const m = new Map<string, Totales>();
  for (const h of data ?? []) sumar(m, (h.usuario as unknown as { nombre: string } | null)?.nombre ?? "—", +h.horas, +h.costo_hora);
  const personas = [...m.entries()].map(([nombre, t]) => ({ nombre, ...t })).sort((a, b) => b.horas - a.horas);
  return { horas: personas.reduce((s, p) => s + p.horas, 0), costo: personas.reduce((s, p) => s + p.costo, 0), personas };
}
