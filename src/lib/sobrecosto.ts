import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { configSistema, tolerancia } from "@/lib/config";
import { evaluarSobrecosto, type Sobrecosto } from "@/lib/presupuesto";
import { cop, pct } from "@/lib/formato";

export type Revision = Sobrecosto & { sobre: string; mensaje: string };

// Revisa si un costo deja su partida (o el proyecto, si no tiene partida) por encima del tope aprobado.
// Devuelve null si no hay tope todavía (el proyecto no ha pasado a producción) o si no se pasa.
export async function revisarTope(proyectoId: string, partidaId: string | null, valor: number, excluirCosto?: string): Promise<Revision | null> {
  const sb = supabaseAdmin();
  const cfg = await configSistema();
  let q = sb.from("costo").select("id, valor, partida_id").eq("proyecto_id", proyectoId).eq("estado", "aprobado");
  if (excluirCosto) q = q.neq("id", excluirCosto);
  const { data: costos } = await q;
  const lista = costos ?? [];

  let tope: number | null = null;
  let sobre = "el proyecto";
  let previo = 0;
  if (partidaId) {
    const { data: p } = await sb.from("partida").select("concepto, tope_costo").eq("id", partidaId).maybeSingle();
    if (p?.tope_costo !== null && p?.tope_costo !== undefined) {
      tope = Number(p.tope_costo);
      sobre = `«${p.concepto}»`;
      previo = lista.filter((c) => c.partida_id === partidaId).reduce((s, c) => s + Number(c.valor), 0);
    }
  }
  if (tope === null) {
    const { data: pr } = await sb.from("proyecto").select("costo_aprobado").eq("id", proyectoId).maybeSingle();
    if (pr?.costo_aprobado === null || pr?.costo_aprobado === undefined) return null;
    tope = Number(pr.costo_aprobado);
    sobre = "el proyecto";
    previo = lista.reduce((s, c) => s + Number(c.valor), 0);
  }
  const r = evaluarSobrecosto(tope, previo + Number(valor), tolerancia(cfg));
  if (r.exceso <= 0) return null;
  const regla = [cfg.tolerancia_pct > 0 && pct(cfg.tolerancia_pct), cfg.tolerancia_valor > 0 && cop(cfg.tolerancia_valor)].filter(Boolean).join(" o ") || "cero";
  const mensaje = `Con este gasto, ${sobre} queda en ${cop(r.total)} contra un tope de ${cop(r.tope)}: ${pct(r.pct)} por encima (${cop(r.exceso)}). La tolerancia es ${regla}.`;
  return { ...r, sobre, mensaje };
}

// Para listas de costos por revisar: qué pasaría con el tope si se aprueba cada uno (por separado).
export async function avisosTope(pendientes: { id: string; proyecto_id: string; partida_id: string | null; valor: number }[]): Promise<Map<string, { texto: string; grave: boolean }>> {
  const avisos = new Map<string, { texto: string; grave: boolean }>();
  if (!pendientes.length) return avisos;
  const sb = supabaseAdmin();
  const proyectos = [...new Set(pendientes.map((c) => c.proyecto_id))];
  const [cfg, { data: ps }, { data: prs }, { data: aprobados }] = await Promise.all([
    configSistema(),
    sb.from("partida").select("id, concepto, tope_costo").in("proyecto_id", proyectos).not("tope_costo", "is", null),
    sb.from("proyecto").select("id, costo_aprobado").in("id", proyectos).not("costo_aprobado", "is", null),
    sb.from("costo").select("proyecto_id, partida_id, valor").in("proyecto_id", proyectos).eq("estado", "aprobado"),
  ]);
  const t = tolerancia(cfg);
  const partida = new Map((ps ?? []).map((p) => [p.id, p]));
  const proyecto = new Map((prs ?? []).map((p) => [p.id, Number(p.costo_aprobado)]));
  for (const c of pendientes) {
    const p = c.partida_id ? partida.get(c.partida_id) : undefined;
    let tope: number | undefined;
    let previo = 0;
    let sobre = "el proyecto";
    if (p) {
      tope = Number(p.tope_costo);
      sobre = `«${p.concepto}»`;
      previo = (aprobados ?? []).filter((x) => x.partida_id === p.id).reduce((s, x) => s + Number(x.valor), 0);
    } else if (proyecto.has(c.proyecto_id)) {
      tope = proyecto.get(c.proyecto_id)!;
      previo = (aprobados ?? []).filter((x) => x.proyecto_id === c.proyecto_id).reduce((s, x) => s + Number(x.valor), 0);
    }
    if (tope === undefined) continue;
    const r = evaluarSobrecosto(tope, previo + c.valor, t);
    if (r.exceso > 0) avisos.set(c.id, { texto: `Si lo apruebas, ${sobre} pasa su tope en ${pct(r.pct)} (${cop(r.exceso)})`, grave: r.requiereAprobacion });
  }
  return avisos;
}
