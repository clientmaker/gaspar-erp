import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle, CheckCircle2, FileText, Hammer, Flag, Receipt, Sparkles, TrendingUp } from "lucide-react";
import { puede, usuarioActual } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { proyectosConResumen } from "@/lib/datos";
import { cop, fecha, hoyBogota, pct } from "@/lib/formato";
import type { Senal } from "@/lib/senales";
import { Encabezado, Indicador, Seccion, Vacio } from "@/components/ui";
import Regenerar from "./regenerar";

const GRAVEDAD = {
  alta: { texto: "Urgente", punto: "bg-error", etiqueta: "bg-error/10 text-error" },
  media: { texto: "Atención", punto: "bg-alerta", etiqueta: "bg-alerta/10 text-alerta" },
  baja: { texto: "Seguimiento", punto: "bg-azul", etiqueta: "bg-azul/15 text-[#0b6a87]" },
} as const;

// Etapas del embudo, con los colores de la marca.
const ETAPAS = [
  { estado: "borrador", texto: "En entrevista", color: "#c9b8dc" },
  { estado: "propuesta", texto: "Propuesta presentada", color: "#24b9e3" },
  { estado: "aprobado", texto: "En producción", color: "#8229d2" },
  { estado: "ejecutado", texto: "Por cerrar", color: "#93c121" },
] as const;

export default async function Tablero() {
  const u = await usuarioActual();
  if (!puede(u, "verTablero")) redirect("/panel/proyectos");

  const [proyectos, { data: tablero }] = await Promise.all([
    proyectosConResumen(),
    supabaseAdmin().from("tablero_diario").select("fecha, resumen, senales, generado_en").order("fecha", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const de = (e: string) => proyectos.filter((p) => p.estado === e);
  const valor = (ps: typeof proyectos) => ps.reduce((s, p) => s + p.resumen.subtotalSinIva, 0);
  const propuestas = de("propuesta");
  const produccion = de("aprobado");
  const porCerrar = de("ejecutado");
  const pendientes = proyectos.flatMap((p) => p.pendientes);
  const decididas = proyectos.filter((p) => !["borrador", "propuesta"].includes(p.estado));
  const ganadas = decididas.filter((p) => p.estado !== "perdido");
  const senales = (tablero?.senales ?? []) as Senal[];
  const esDeHoy = tablero?.fecha === hoyBogota();
  const embudo = ETAPAS.map((e) => ({ ...e, n: de(e.estado).length, valor: valor(de(e.estado)) }));
  const totalEmbudo = embudo.reduce((s, e) => s + e.n, 0);
  const nombre = u!.nombre.split(" ")[0];
  const hora = Number(new Date().toLocaleString("en-US", { hour: "numeric", hour12: false, timeZone: "America/Bogota" }));
  const saludo = hora < 12 ? "Buenos días" : hora < 19 ? "Buenas tardes" : "Buenas noches";

  return (
    <main className="entrada flex flex-col gap-6">
      <Encabezado
        titulo={`${saludo}, ${nombre}`}
        detalle={tablero ? `Revisión del agente: ${fecha(tablero.fecha)}${esDeHoy ? "" : " · la de hoy sale a las 5:00 a. m."}` : "El agente aún no ha hecho su primera revisión."}
        acciones={<Regenerar />}
      />

      <section className="grid grid-cols-2 gap-4 xl:grid-cols-5">
        <Indicador icono={FileText} tono="azul" titulo="Propuestas abiertas" valor={String(propuestas.length)} detalle={cop(valor(propuestas))} href="/panel/proyectos?ver=propuesta" />
        <Indicador icono={Hammer} tono="morado" titulo="En producción" valor={String(produccion.length)} detalle={cop(valor(produccion))} href="/panel/proyectos?ver=aprobado" />
        <Indicador icono={Flag} tono="verde" titulo="Por cerrar" valor={String(porCerrar.length)} detalle={`${porCerrar.filter((p) => p.pendientes.length).length} con costos por revisar`} href="/panel/proyectos?ver=ejecutado" />
        <Indicador icono={Receipt} tono="ambar" titulo="Legalizaciones por revisar" valor={String(pendientes.length)} detalle={cop(pendientes.reduce((s, x) => s + x.valor, 0))} href="/panel/costos" />
        <Indicador icono={TrendingUp} tono="oscuro" titulo="Conversión" valor={decididas.length ? pct(ganadas.length / decididas.length) : "—"} detalle={`${ganadas.length} de ${decididas.length} propuestas decididas`} />
      </section>

      <div className="grid gap-6 xl:grid-cols-[1fr_24rem]">
        <div className="flex flex-col gap-6">
          {tablero?.resumen && (
            <section className="vidrio-oscuro relative overflow-hidden rounded-[20px] p-6">
              <div className="absolute -right-10 -top-10 size-44 rounded-full bg-primario/50 blur-3xl" /><div className="absolute -bottom-16 left-10 size-40 rounded-full bg-azul/25 blur-3xl" />
              <p className="relative flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#c9a3f2]"><Sparkles className="size-4" /> Resumen del agente</p>
              <p className="relative mt-3 max-w-3xl text-[1.05rem] leading-relaxed text-white/90">{tablero.resumen}</p>
            </section>
          )}

          <Seccion titulo="Por gestionar" detalle={senales.length ? `${senales.length} alertas en la última revisión` : undefined} sinRelleno>
            {senales.length === 0 ? (
              <Vacio icono={CheckCircle2} titulo="Nada pendiente" texto="En la última revisión no hubo proyectos con alertas." />
            ) : (
              <ul className="divide-y divide-borde">
                {senales.map((s, i) => {
                  const g = GRAVEDAD[s.gravedad as keyof typeof GRAVEDAD] ?? GRAVEDAD.baja;
                  return (
                    <li key={i}>
                      <Link href={`/panel/proyectos/${s.proyecto_id}`} className="flex items-start gap-4 px-5 py-4 text-texto no-underline transition-colors hover:bg-[#faf7fe]">
                        <span className={`mt-1.5 size-2.5 shrink-0 rounded-full ${g.punto}`} />
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold">{s.proyecto}</p>
                          <p className="text-sm text-suave">{s.texto}</p>
                        </div>
                        <span className={`etiqueta shrink-0 ${g.etiqueta}`}>{g.texto}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </Seccion>
        </div>

        <Seccion titulo="Proyectos activos" detalle={`${totalEmbudo} proyectos · ${cop(embudo.reduce((s, e) => s + e.valor, 0))}`}>
          {totalEmbudo === 0 ? (
            <Vacio icono={AlertTriangle} titulo="Sin proyectos activos" texto="Cuando los ejecutivos de cuenta suban propuestas, aquí verás en qué etapa va cada una." />
          ) : (
            <div className="flex flex-col gap-5">
              <div className="flex h-3 overflow-hidden rounded-full bg-superficie-2">
                {embudo.filter((e) => e.n).map((e) => <div key={e.estado} style={{ width: `${(e.n / totalEmbudo) * 100}%`, background: e.color }} title={e.texto} />)}
              </div>
              <ul className="flex flex-col gap-3">
                {embudo.map((e) => (
                  <li key={e.estado} className="flex items-center gap-3 text-sm">
                    <span className="size-2.5 rounded-sm" style={{ background: e.color }} />
                    <span className="flex-1">{e.texto}</span>
                    <span className="cifra w-6 text-right">{e.n}</span>
                    <span className="w-28 text-right text-xs tabular-nums text-suave">{cop(e.valor)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Seccion>
      </div>
    </main>
  );
}
