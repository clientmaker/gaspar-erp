import { redirect } from "next/navigation";
import { AlarmClock, CalendarDays, CheckCircle2, OctagonAlert } from "lucide-react";
import { Encabezado, Indicador } from "@/components/ui";
import { puede, usuarioActual } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { hoyBogota } from "@/lib/formato";
import type { Tarea } from "@/lib/trafico";
import Tablero from "./tablero";

const sumarDias = (iso: string, d: number) => new Date(Date.parse(iso) + d * 86_400_000).toISOString().slice(0, 10);
const finDeSemana = (iso: string) => sumarDias(iso, 6 - ((new Date(iso + "T12:00:00Z").getUTCDay() + 6) % 7));

export default async function Trafico() {
  const u = await usuarioActual();
  if (!puede(u, "verTrafico")) redirect("/panel");
  const hoy = hoyBogota();
  const domingo = finDeSemana(hoy);
  const hace14 = sumarDias(hoy, -14);
  const sb = supabaseAdmin();

  const [{ data: abiertas }, { data: listas }, { data: proyectos }, { data: usuarios }] = await Promise.all([
    sb.from("trafico_tarea").select("id, proyecto_id, titulo, notas, area, responsable_id, fecha_entrega, prioridad, estado, terminada_en").neq("estado", "lista"),
    sb.from("trafico_tarea").select("id, proyecto_id, titulo, notas, area, responsable_id, fecha_entrega, prioridad, estado, terminada_en").eq("estado", "lista").gte("terminada_en", hace14),
    sb.from("proyecto").select("id, nombre, estado, fecha_inicio, cliente(nombre)").in("estado", ["borrador", "propuesta", "aprobado", "ejecutado"]).order("nombre"),
    sb.from("usuario").select("id, nombre").eq("activo", true).order("nombre"),
  ]);
  const tareas = [...(abiertas ?? []), ...(listas ?? [])] as Tarea[];
  const ab = abiertas ?? [];
  const vencidas = ab.filter((t) => t.fecha_entrega && t.fecha_entrega < hoy).length;
  const semana = ab.filter((t) => t.fecha_entrega && t.fecha_entrega >= hoy && t.fecha_entrega <= domingo).length;
  const bloqueadas = ab.filter((t) => t.estado === "bloqueada").length;
  const listasSemana = (listas ?? []).filter((t) => t.terminada_en && t.terminada_en.slice(0, 10) >= sumarDias(domingo, -6)).length;

  return (
    <main className="entrada flex flex-col gap-6">
      <Encabezado titulo="Tráfico" detalle="Lo que hay que entregar en cada proyecto, quién lo tiene y en qué va. Es la base de la reunión semanal." />
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Indicador icono={AlarmClock} titulo="Vencidas" valor={String(vencidas)} tono={vencidas ? "ambar" : "verde"} detalle={vencidas ? "Con fecha de entrega pasada" : "Nada atrasado"} />
        <Indicador icono={CalendarDays} titulo="Para esta semana" valor={String(semana)} tono="azul" detalle="Entregas hasta el domingo" />
        <Indicador icono={OctagonAlert} titulo="Bloqueadas" valor={String(bloqueadas)} tono={bloqueadas ? "ambar" : "oscuro"} detalle="Esperan algo para avanzar" />
        <Indicador icono={CheckCircle2} titulo="Listas esta semana" valor={String(listasSemana)} tono="verde" />
      </div>
      <Tablero
        tareas={tareas}
        proyectos={(proyectos ?? []).map((p) => ({ id: p.id, nombre: p.nombre, cliente: (p.cliente as unknown as { nombre: string } | null)?.nombre ?? null, fecha_inicio: p.fecha_inicio }))}
        usuarios={usuarios ?? []}
        yo={u!.id}
        gestiona={puede(u, "gestionarTrafico")}
        hoy={hoy}
      />
    </main>
  );
}
