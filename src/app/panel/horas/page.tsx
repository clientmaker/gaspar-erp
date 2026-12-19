import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronLeft, ChevronRight, Clock } from "lucide-react";
import { Encabezado, Seccion, Vacio } from "@/components/ui";
import { puede, usuarioActual } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { ACTIVIDADES } from "@/lib/horas";
import { cop, fecha, hoyBogota } from "@/lib/formato";
import Registro, { Borrar } from "./registro";

const h = (n: number) => n.toLocaleString("es-CO", { maximumFractionDigits: 2 });
const sumarDias = (iso: string, d: number) => new Date(Date.parse(iso) + d * 86_400_000).toISOString().slice(0, 10);
const lunes = (iso: string) => sumarDias(iso, -((new Date(iso + "T12:00:00Z").getUTCDay() + 6) % 7));

export default async function Horas({ searchParams }: { searchParams: Promise<{ semana?: string; ver?: string; mes?: string }> }) {
  const u = await usuarioActual();
  if (!puede(u, "registrarHoras")) redirect("/panel");
  const sp = await searchParams;
  const hoy = hoyBogota();
  const equipo = puede(u, "verHorasEquipo") && sp.ver === "equipo";
  const sb = supabaseAdmin();

  const [{ data: proyectos }, { data: clientes }] = await Promise.all([
    sb.from("proyecto").select("id, nombre, cliente(nombre)").in("estado", ["propuesta", "aprobado", "ejecutado"]).order("nombre"),
    sb.from("cliente").select("id, nombre").order("nombre"),
  ]);

  const tabs = puede(u, "verHorasEquipo") && (
    <nav className="segmento self-start">
      <Link href="/panel/horas" aria-current={!equipo ? "page" : undefined}>Mis horas</Link>
      <Link href="/panel/horas?ver=equipo" aria-current={equipo ? "page" : undefined}>Equipo</Link>
    </nav>
  );

  if (equipo) {
    const mes = /^\d{4}-\d{2}$/.test(sp.mes ?? "") ? sp.mes! : hoy.slice(0, 7);
    const ini = `${mes}-01`;
    const fin = sumarDias(`${mes}-28`, 4).slice(0, 7) + "-01";
    const { data: regs } = await sb.from("registro_hora").select("horas, costo_hora, actividad, proyecto_id, cliente_id, usuario(nombre), proyecto(nombre, cliente(nombre)), cliente(nombre)").gte("fecha", ini).lt("fecha", fin);
    const agrupar = (clave: (r: NonNullable<typeof regs>[number]) => string) => {
      const m = new Map<string, { horas: number; costo: number }>();
      for (const r of regs ?? []) {
        const k = clave(r);
        const t = m.get(k) ?? { horas: 0, costo: 0 };
        t.horas += +r.horas;
        t.costo += +r.horas * +r.costo_hora;
        m.set(k, t);
      }
      return [...m.entries()].sort((a, b) => b[1].horas - a[1].horas);
    };
    const nombre = (x: unknown) => (x as { nombre: string } | null)?.nombre;
    const personas = agrupar((r) => nombre(r.usuario) ?? "—");
    const porProyecto = agrupar((r) => nombre(r.proyecto) ?? (r.cliente_id ? `${nombre(r.cliente)} (sin proyecto)` : "Interno"));
    const porCliente = agrupar((r) => nombre((r.proyecto as unknown as { cliente: unknown } | null)?.cliente) ?? nombre(r.cliente) ?? "Interno");
    const porActividad = agrupar((r) => ACTIVIDADES[r.actividad] ?? r.actividad);
    const total = personas.reduce((s, [, t]) => s + t.horas, 0);
    const mesAnt = sumarDias(ini, -1).slice(0, 7);
    const mesSig = fin.slice(0, 7);
    const titulo = new Date(ini + "T12:00:00Z").toLocaleDateString("es-CO", { month: "long", year: "numeric", timeZone: "UTC" });
    const tabla = (titulo: string, filas: [string, { horas: number; costo: number }][], detalle?: string) => (
      <Seccion titulo={titulo} detalle={detalle} sinRelleno>
        {filas.length === 0 ? <p className="px-5 py-6 text-sm text-suave">Sin horas en este mes.</p> : (
          <table className="tabla tabla-compacta">
            <thead><tr><th>{titulo.split(" ").pop()}</th><th className="num">Horas</th><th className="num">%</th><th className="num">Costo</th></tr></thead>
            <tbody>
              {filas.slice(0, 15).map(([k, t]) => (
                <tr key={k}><td>{k}</td><td className="num">{h(t.horas)}</td><td className="num text-suave">{total ? Math.round((t.horas / total) * 100) : 0} %</td><td className="num">{t.costo ? cop(t.costo) : "—"}</td></tr>
              ))}
            </tbody>
          </table>
        )}
      </Seccion>
    );
    return (
      <main className="entrada flex flex-col gap-6">
        <Encabezado titulo="Horas del equipo" detalle={`${h(total)} horas registradas en ${titulo}. El costo usa el valor por hora de cada persona en Usuarios.`}
          acciones={<div className="flex items-center gap-1"><Link className="btn btn-secundario no-underline" aria-label="Mes anterior" href={`?ver=equipo&mes=${mesAnt}`}><ChevronLeft className="ico" /></Link><Link className="btn btn-secundario no-underline" aria-label="Mes siguiente" href={`?ver=equipo&mes=${mesSig}`}><ChevronRight className="ico" /></Link></div>} />
        {tabs}
        <div className="grid items-start gap-6 xl:grid-cols-2">
          {tabla("Por persona", personas)}
          {tabla("Por cliente", porCliente, "Los clientes que más tiempo del equipo consumen.")}
          {tabla("Por proyecto", porProyecto)}
          {tabla("Por actividad", porActividad)}
        </div>
      </main>
    );
  }

  const semana = lunes(/^\d{4}-\d{2}-\d{2}$/.test(sp.semana ?? "") ? sp.semana! : hoy);
  const finSemana = sumarDias(semana, 7);
  const { data: mias } = await sb.from("registro_hora").select("id, fecha, horas, actividad, nota, proyecto(nombre), cliente(nombre)").eq("usuario_id", u!.id).gte("fecha", semana).lt("fecha", finSemana).order("fecha").order("creado_en");
  const dias = Array.from({ length: 7 }, (_, i) => sumarDias(semana, i));
  const totalSemana = (mias ?? []).reduce((s, r) => s + +r.horas, 0);

  return (
    <main className="entrada flex flex-col gap-6">
      <Encabezado titulo="Horas" detalle="Registra el tiempo que le dedicas a cada proyecto o cliente. Con esto se sabe qué clientes demandan más del equipo." />
      {tabs}
      <Seccion titulo="Registrar horas">
        <Registro
          proyectos={(proyectos ?? []).map((p) => ({ id: p.id, nombre: p.nombre, cliente: (p.cliente as unknown as { nombre: string } | null)?.nombre ?? null }))}
          clientes={clientes ?? []} actividades={ACTIVIDADES} hoy={hoy}
        />
      </Seccion>
      <Seccion
        titulo={`Semana del ${fecha(semana)}`}
        detalle={`${h(totalSemana)} horas`}
        acciones={<div className="flex items-center gap-1"><Link className="btn btn-secundario no-underline" aria-label="Semana anterior" href={`?semana=${sumarDias(semana, -7)}`}><ChevronLeft className="ico" /></Link>{finSemana <= hoy && <Link className="btn btn-secundario no-underline" aria-label="Semana siguiente" href={`?semana=${finSemana}`}><ChevronRight className="ico" /></Link>}</div>}
        sinRelleno
      >
        {(mias ?? []).length === 0 ? <Vacio icono={Clock} titulo="Sin horas esta semana" texto="Registra lo que trabajaste en cada proyecto. Bastan bloques de media hora." /> : (
          <ul className="divide-y divide-borde">
            {dias.map((d) => {
              const del = (mias ?? []).filter((r) => r.fecha === d);
              if (!del.length) return null;
              return (
                <li key={d} className="px-5 py-3">
                  <p className="mb-1 flex justify-between text-sm font-semibold"><span>{fecha(d)}</span><span className="tabular-nums">{h(del.reduce((s, r) => s + +r.horas, 0))} h</span></p>
                  <ul className="flex flex-col gap-1">
                    {del.map((r) => (
                      <li key={r.id} className="flex items-center gap-3 text-sm">
                        <span className="w-12 text-right tabular-nums text-suave">{h(+r.horas)} h</span>
                        <span className="flex-1">{(r.proyecto as unknown as { nombre: string } | null)?.nombre ?? (r.cliente as unknown as { nombre: string } | null)?.nombre ?? "Interno"} <span className="text-suave">· {ACTIVIDADES[r.actividad] ?? r.actividad}{r.nota ? ` · ${r.nota}` : ""}</span></span>
                        <Borrar id={r.id} />
                      </li>
                    ))}
                  </ul>
                </li>
              );
            })}
          </ul>
        )}
      </Seccion>
    </main>
  );
}
