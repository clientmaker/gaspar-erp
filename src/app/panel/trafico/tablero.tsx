"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ListChecks, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { enviar } from "@/lib/cliente";
import { AREAS, ESTADOS_TAREA, PRIORIDADES, ordenar, type Tarea } from "@/lib/trafico";

type Proyecto = { id: string; nombre: string; cliente: string | null; fecha_inicio: string | null };
type Usuario = { id: string; nombre: string };
type Vista = "proyecto" | "persona" | "mias";

const TONO_ESTADO: Record<string, string> = {
  pendiente: "bg-oscuro/5 text-texto",
  en_curso: "bg-azul/15 text-[#0b6a87]",
  en_revision: "bg-primario/10 text-primario",
  bloqueada: "bg-alerta/10 text-alerta",
  lista: "bg-verde/20 text-acento",
};
const VACIA = { titulo: "", notas: "", proyecto_id: "", responsable_id: "", fecha_entrega: "", area: "produccion", prioridad: "media", estado: "pendiente" };
const corta = (iso: string) => new Date(iso + "T12:00:00Z").toLocaleDateString("es-CO", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

export default function Tablero({ tareas, proyectos, usuarios, yo, gestiona, hoy }: {
  tareas: Tarea[]; proyectos: Proyecto[]; usuarios: Usuario[]; yo: string; gestiona: boolean; hoy: string;
}) {
  const router = useRouter();
  const [vista, setVista] = useState<Vista>(gestiona ? "proyecto" : "mias");
  const [filtroProyecto, setFiltroProyecto] = useState("");
  const [filtroPersona, setFiltroPersona] = useState("");
  const [verListas, setVerListas] = useState(false);
  const [form, setForm] = useState<null | (typeof VACIA & { id?: string })>(null);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [cambios, setCambios] = useState<Record<string, string>>({});

  const nombreProyecto = useMemo(() => new Map(proyectos.map((p) => [p.id, p])), [proyectos]);
  const nombrePersona = useMemo(() => new Map(usuarios.map((u) => [u.id, u.nombre])), [usuarios]);

  const visibles = ordenar(tareas.map((t) => (cambios[t.id] ? { ...t, estado: cambios[t.id] } : t)).filter((t) =>
    (verListas || t.estado !== "lista") &&
    (!filtroProyecto || (filtroProyecto === "interna" ? !t.proyecto_id : t.proyecto_id === filtroProyecto)) &&
    (!filtroPersona || (filtroPersona === "nadie" ? !t.responsable_id : t.responsable_id === filtroPersona)) &&
    (vista !== "mias" || t.responsable_id === yo)));

  const grupos = useMemo(() => {
    const m = new Map<string, Tarea[]>();
    for (const t of visibles) {
      const k = vista === "persona" ? t.responsable_id ?? "" : vista === "proyecto" ? t.proyecto_id ?? "" : "mias";
      m.set(k, [...(m.get(k) ?? []), t]);
    }
    const titulo = (k: string) => vista === "persona" ? nombrePersona.get(k) ?? "Sin responsable" : vista === "proyecto" ? nombreProyecto.get(k)?.nombre ?? "Tareas internas" : "Mis tareas";
    // Primero los grupos con la entrega más próxima.
    return [...m.entries()].map(([k, ts]) => ({ k, titulo: titulo(k), ts })).sort((a, b) =>
      (a.k === "" ? 1 : 0) - (b.k === "" ? 1 : 0) || (a.ts[0].fecha_entrega ?? "9999").localeCompare(b.ts[0].fecha_entrega ?? "9999"));
  }, [visibles, vista, nombrePersona, nombreProyecto]);

  async function cambiarEstado(t: Tarea, estado: string) {
    setCambios((c) => ({ ...c, [t.id]: estado }));
    try {
      await enviar("/api/trafico", "PATCH", { id: t.id, estado });
      router.refresh();
    } catch (err) {
      setCambios((c) => { const n = { ...c }; delete n[t.id]; return n; });
      setAviso((err as Error).message);
    }
  }

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    setOcupado(true);
    setAviso(null);
    try {
      await enviar("/api/trafico", form.id ? "PATCH" : "POST", form);
      setForm(null);
      router.refresh();
    } catch (err) {
      setAviso((err as Error).message);
    } finally {
      setOcupado(false);
    }
  }

  async function borrar(t: Tarea) {
    if (!confirm(`¿Borrar la tarea "${t.titulo}"?`)) return;
    try {
      await enviar(`/api/trafico?id=${t.id}`, "DELETE");
      router.refresh();
    } catch (err) {
      setAviso((err as Error).message);
    }
  }

  function editar(t: Tarea) {
    setForm({
      id: t.id, titulo: t.titulo, notas: t.notas ?? "", proyecto_id: t.proyecto_id ?? "", responsable_id: t.responsable_id ?? "",
      fecha_entrega: t.fecha_entrega ?? "", area: t.area, prioridad: t.prioridad, estado: t.estado,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <nav className="segmento" aria-label="Agrupar tareas">
          {(gestiona ? (["proyecto", "persona", "mias"] as const) : (["mias", "proyecto", "persona"] as const)).map((v) => (
            <button key={v} type="button" aria-current={vista === v ? "page" : undefined} onClick={() => setVista(v)}>
              {v === "proyecto" ? "Por proyecto" : v === "persona" ? "Por persona" : "Mis tareas"}
            </button>
          ))}
        </nav>
        <select className="campo w-auto" aria-label="Filtrar por proyecto" value={filtroProyecto} onChange={(e) => setFiltroProyecto(e.target.value)}>
          <option value="">Todos los proyectos</option>
          {proyectos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
          <option value="interna">Tareas internas</option>
        </select>
        {vista !== "mias" && (
          <select className="campo w-auto" aria-label="Filtrar por responsable" value={filtroPersona} onChange={(e) => setFiltroPersona(e.target.value)}>
            <option value="">Todo el equipo</option>
            {usuarios.map((u) => <option key={u.id} value={u.id}>{u.nombre}</option>)}
            <option value="nadie">Sin responsable</option>
          </select>
        )}
        <label className="flex items-center gap-2 text-sm text-suave">
          <input type="checkbox" checked={verListas} onChange={(e) => setVerListas(e.target.checked)} /> Ver las listas de las últimas dos semanas
        </label>
        {gestiona && !form && (
          <button type="button" className="btn ml-auto" onClick={() => setForm({ ...VACIA, proyecto_id: filtroProyecto !== "interna" ? filtroProyecto : "" })}>
            <Plus className="ico" /> Nueva tarea
          </button>
        )}
      </div>

      {aviso && <p role="alert" className="text-sm text-error">{aviso}</p>}

      {form && (
        <form onSubmit={guardar} className="tarjeta grid gap-4 p-5 md:grid-cols-6">
          <div className="flex items-center justify-between md:col-span-6">
            <p className="font-semibold">{form.id ? "Editar tarea" : "Nueva tarea"}</p>
            <button type="button" aria-label="Cerrar" className="rounded-lg p-1.5 text-suave hover:bg-superficie-2" onClick={() => setForm(null)}><X className="ico" /></button>
          </div>
          <label className="etiqueta-campo md:col-span-4">Qué hay que hacer
            <input autoFocus className="campo" required value={form.titulo} onChange={(e) => setForm({ ...form, titulo: e.target.value })} placeholder="Render del escenario para aprobación del cliente" />
          </label>
          <label className="etiqueta-campo md:col-span-2">Proyecto
            <select className="campo" value={form.proyecto_id} onChange={(e) => setForm({ ...form, proyecto_id: e.target.value })}>
              <option value="">Tarea interna, sin proyecto</option>
              {proyectos.map((p) => <option key={p.id} value={p.id}>{p.nombre}{p.cliente ? ` · ${p.cliente}` : ""}</option>)}
            </select>
          </label>
          <label className="etiqueta-campo md:col-span-2">Responsable
            <select className="campo" value={form.responsable_id} onChange={(e) => setForm({ ...form, responsable_id: e.target.value })}>
              <option value="">Sin asignar</option>
              {usuarios.map((u) => <option key={u.id} value={u.id}>{u.nombre}</option>)}
            </select>
          </label>
          <label className="etiqueta-campo">Entrega
            <input type="date" className="campo" value={form.fecha_entrega} onChange={(e) => setForm({ ...form, fecha_entrega: e.target.value })} />
          </label>
          <label className="etiqueta-campo">Área
            <select className="campo" value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })}>
              {Object.entries(AREAS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
            </select>
          </label>
          <label className="etiqueta-campo">Prioridad
            <select className="campo" value={form.prioridad} onChange={(e) => setForm({ ...form, prioridad: e.target.value })}>
              {Object.entries(PRIORIDADES).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
            </select>
          </label>
          <label className="etiqueta-campo">Estado
            <select className="campo" value={form.estado} onChange={(e) => setForm({ ...form, estado: e.target.value })}>
              {Object.entries(ESTADOS_TAREA).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
            </select>
          </label>
          <label className="etiqueta-campo md:col-span-5">Notas (opcional)
            <input className="campo" value={form.notas} onChange={(e) => setForm({ ...form, notas: e.target.value })} placeholder="Qué falta, de quién depende o el enlace al archivo" />
          </label>
          <div className="flex items-end">
            <button className="btn w-full justify-center" disabled={ocupado}>{ocupado ? <Loader2 className="ico animate-spin" /> : null} {form.id ? "Guardar" : "Crear tarea"}</button>
          </div>
        </form>
      )}

      {grupos.length === 0 ? (
        <div className="tarjeta flex flex-col items-center px-6 py-12 text-center">
          <span className="grid size-12 place-items-center rounded-2xl bg-primario/10 text-primario"><ListChecks className="size-6" /></span>
          <p className="mt-4 font-semibold">{vista === "mias" ? "No tienes tareas abiertas" : "No hay tareas con estos filtros"}</p>
          <p className="mt-1 max-w-sm text-sm text-suave">{gestiona ? "Crea las tareas de cada proyecto con su responsable y su fecha de entrega. En la reunión de tráfico se revisan aquí." : "Cuando te asignen una tarea, aparece aquí con su fecha de entrega."}</p>
        </div>
      ) : grupos.map((g) => {
        const p = vista === "proyecto" ? nombreProyecto.get(g.k) : undefined;
        const abiertas = g.ts.filter((t) => t.estado !== "lista").length;
        const atrasadas = g.ts.filter((t) => t.estado !== "lista" && t.fecha_entrega && t.fecha_entrega < hoy).length;
        return (
          <section key={g.k || "sin"} className="tarjeta overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-borde px-5 py-3">
              <div>
                <h2 className="font-semibold">{p ? <Link href={`/panel/proyectos/${p.id}`} className="hover:underline">{g.titulo}</Link> : g.titulo}</h2>
                <p className="text-sm text-suave">
                  {p?.cliente ? `${p.cliente} · ` : ""}{abiertas} abierta{abiertas === 1 ? "" : "s"}{atrasadas ? ` · ${atrasadas} vencida${atrasadas === 1 ? "" : "s"}` : ""}
                  {p?.fecha_inicio ? ` · Evento ${corta(p.fecha_inicio)}` : ""}
                </p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="tabla tabla-compacta min-w-[46rem]">
                <thead><tr><th>Estado</th><th>Tarea</th><th>{vista === "persona" ? "Proyecto" : "Responsable"}</th><th>Entrega</th><th>Prioridad</th><th><span className="sr-only">Acciones</span></th></tr></thead>
                <tbody>
                  {g.ts.map((t) => {
                    const puedeEstado = gestiona || t.responsable_id === yo;
                    const vencida = t.estado !== "lista" && t.fecha_entrega && t.fecha_entrega < hoy;
                    const esHoy = t.fecha_entrega === hoy;
                    return (
                      <tr key={t.id} className={t.estado === "lista" ? "opacity-60" : undefined}>
                        <td className="w-36">
                          {puedeEstado ? (
                            <select aria-label={`Estado de ${t.titulo}`} className={`w-full rounded-full border-0 px-3 py-1 text-xs font-semibold ${TONO_ESTADO[t.estado]}`} value={t.estado} onChange={(e) => cambiarEstado(t, e.target.value)}>
                              {Object.entries(ESTADOS_TAREA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                            </select>
                          ) : <span className={`rounded-full px-3 py-1 text-xs font-semibold ${TONO_ESTADO[t.estado]}`}>{ESTADOS_TAREA[t.estado]}</span>}
                        </td>
                        <td>
                          <p className={t.estado === "lista" ? "line-through" : "font-medium"}>{t.titulo}</p>
                          <p className="text-xs text-suave">{AREAS[t.area]}{vista === "proyecto" || !t.proyecto_id || vista === "persona" ? "" : ` · ${nombreProyecto.get(t.proyecto_id)?.nombre ?? ""}`}{t.notas ? ` · ${t.notas}` : ""}</p>
                        </td>
                        <td className="text-sm">{vista === "persona" ? (t.proyecto_id ? nombreProyecto.get(t.proyecto_id)?.nombre ?? "—" : "Interna") : t.responsable_id ? nombrePersona.get(t.responsable_id) ?? "—" : <span className="text-suave">Sin asignar</span>}</td>
                        <td className={`whitespace-nowrap text-sm ${vencida ? "font-semibold text-error" : esHoy ? "font-semibold text-alerta" : ""}`}>
                          {t.fecha_entrega ? (esHoy ? "Hoy" : corta(t.fecha_entrega)) : <span className="text-suave">Sin fecha</span>}
                          {vencida && <span className="block text-xs font-normal">Vencida</span>}
                        </td>
                        <td className="text-sm">{t.prioridad === "alta" ? <span className="font-semibold text-primario">Alta</span> : PRIORIDADES[t.prioridad]}</td>
                        <td className="w-20 text-right">
                          {gestiona && (
                            <span className="inline-flex gap-1">
                              <button type="button" aria-label={`Editar ${t.titulo}`} className="rounded-lg p-1.5 text-suave hover:bg-superficie-2 hover:text-texto" onClick={() => editar(t)}><Pencil className="size-4" /></button>
                              <button type="button" aria-label={`Borrar ${t.titulo}`} className="rounded-lg p-1.5 text-suave hover:bg-superficie-2 hover:text-error" onClick={() => borrar(t)}><Trash2 className="size-4" /></button>
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}
    </div>
  );
}
