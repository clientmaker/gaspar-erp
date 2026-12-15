import { notFound, redirect } from "next/navigation";
import { puede, usuarioActual } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { cumplimiento } from "@/lib/resultados";
import { fecha, rango } from "@/lib/formato";
import Marca from "@/components/marca";
import Imprimir from "@/app/oc/[oid]/imprimir";

export const dynamic = "force-dynamic";
const fmt = (n: number) => n.toLocaleString("es-CO", { maximumFractionDigits: 2 });

// Informe del proyecto para el cliente: datos del evento, resultados contra metas y satisfacción.
export default async function Informe({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const u = await usuarioActual();
  if (!u) redirect("/ingresar");
  if (!puede(u, "verPresupuesto")) redirect("/panel");
  const sb = supabaseAdmin();
  const [{ data: p }, { data: ind }, { data: enc }] = await Promise.all([
    sb.from("proyecto").select("nombre, codigo, ciudad, lugar, fecha_inicio, fecha_fin, estado, cliente(nombre), comercial:usuario!proyecto_comercial_id_fkey(nombre), productor:usuario!proyecto_productor_id_fkey(nombre)").eq("id", id).maybeSingle(),
    sb.from("indicador_evento").select("nombre, valor, meta, unidad").eq("proyecto_id", id).order("orden"),
    sb.from("encuesta").select("nota, calidad, servicio, comentario, respondida_en").eq("proyecto_id", id).not("respondida_en", "is", null).maybeSingle(),
  ]);
  if (!p) notFound();
  const cliente = (p.cliente as unknown as { nombre: string } | null)?.nombre;
  const comercial = (p.comercial as unknown as { nombre: string } | null)?.nombre;
  const productor = (p.productor as unknown as { nombre: string } | null)?.nombre;
  const indicadores = (ind ?? []).map((x) => ({ ...x, valor: +x.valor, meta: x.meta === null ? null : +x.meta }));
  const conMeta = indicadores.filter((x) => x.meta);
  const cumplidos = conMeta.filter((x) => (cumplimiento(x.valor, x.meta) ?? 0) >= 1).length;

  return (
    <div className="py-8 print:py-0">
      <div className="mx-auto mb-4 flex max-w-[52rem] justify-end print:hidden"><Imprimir /></div>
      <main className="oc-hoja mx-auto max-w-[52rem] overflow-hidden rounded-2xl bg-white shadow-[0_20px_60px_-20px_rgb(40_20_70/.35)] print:rounded-none print:shadow-none">
        <header className="bg-gradient-to-br from-[#8229d2] to-[#4b1784] px-10 py-9 text-white">
          <Marca alto={30} />
          <p className="mt-8 text-xs font-semibold uppercase tracking-[0.16em] text-white/75">Informe del proyecto</p>
          <h1 className="mt-1 text-3xl font-extrabold leading-tight tracking-tight">{p.nombre}</h1>
          <p className="mt-2 text-sm text-white/85">{[cliente, rango(p.fecha_inicio, p.fecha_fin), [p.lugar, p.ciudad].filter(Boolean).join(", ")].filter(Boolean).join(" · ")}</p>
        </header>

        <section className="px-10 py-8">
          <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-suave">Resultados</h2>
          {indicadores.length === 0 ? <p className="mt-3 text-sm text-suave">Aún no se han registrado resultados del evento.</p> : (
            <>
              {conMeta.length > 0 && <p className="mt-2 text-lg font-bold">{cumplidos} de {conMeta.length} metas cumplidas</p>}
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                {indicadores.map((x) => {
                  const c = cumplimiento(x.valor, x.meta);
                  return (
                    <div key={x.nombre} className="rounded-2xl border border-borde p-5">
                      <p className="text-sm font-semibold text-suave">{x.nombre}</p>
                      <p className="cifra mt-1 text-4xl">{fmt(x.valor)}<span className="ml-1 text-base font-semibold text-suave">{x.unidad ?? ""}</span></p>
                      {x.meta && c !== null && (
                        <>
                          <div className="mt-3 h-2 overflow-hidden rounded-full bg-superficie-2"><div className={`h-full rounded-full ${c >= 1 ? "bg-acento" : "bg-primario"}`} style={{ width: `${Math.min(c, 1) * 100}%` }} /></div>
                          <p className="mt-1.5 text-xs text-suave">Meta {fmt(x.meta)} · {Math.round(c * 100)} %</p>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </section>

        {enc && (
          <section className="border-t border-borde px-10 py-8">
            <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-suave">Satisfacción</h2>
            <div className="mt-4 flex flex-wrap gap-10">
              <div><p className="cifra text-4xl">{enc.nota}<span className="text-lg text-suave">/10</span></p><p className="text-xs text-suave">Probabilidad de recomendarnos</p></div>
              {enc.calidad && <div><p className="cifra text-4xl">{enc.calidad}<span className="text-lg text-suave">/5</span></p><p className="text-xs text-suave">Producción y calidad</p></div>}
              {enc.servicio && <div><p className="cifra text-4xl">{enc.servicio}<span className="text-lg text-suave">/5</span></p><p className="text-xs text-suave">Atención del equipo</p></div>}
            </div>
            {enc.comentario && <blockquote className="mt-5 text-sm italic">“{enc.comentario}”</blockquote>}
          </section>
        )}

        <footer className="flex flex-wrap justify-between gap-4 border-t border-borde px-10 py-6 text-xs text-suave">
          <span>{[comercial && `Comercial: ${comercial}`, productor && `Producción: ${productor}`].filter(Boolean).join(" · ") || "Gaspar Experiential"}</span>
          <span>Generado el {fecha(new Date().toISOString())}{p.codigo ? ` · ${p.codigo}` : ""}</span>
        </footer>
      </main>
    </div>
  );
}
