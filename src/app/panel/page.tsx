import { redirect } from "next/navigation";
import { puede, usuarioActual } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { proyectosConResumen } from "@/lib/datos";
import { cop, fecha, hoyBogota, pct } from "@/lib/formato";
import type { Senal } from "@/lib/senales";
import Regenerar from "./regenerar";

export default async function Tablero() {
  const u = await usuarioActual();
  if (!puede(u, "verTablero")) redirect("/panel/proyectos");

  const [proyectos, { data: tablero }] = await Promise.all([
    proyectosConResumen(),
    supabaseAdmin().from("tablero_diario").select("fecha, resumen, senales, generado_en").order("fecha", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const de = (e: string) => proyectos.filter((p) => p.estado === e);
  const propuestas = de("propuesta");
  const produccion = de("aprobado");
  const porCerrar = de("ejecutado");
  const pendientes = proyectos.flatMap((p) => p.pendientes);
  const decididas = proyectos.filter((p) => p.estado !== "borrador" && p.estado !== "propuesta");
  const ganadas = decididas.filter((p) => p.estado !== "perdido");
  const senales = (tablero?.senales ?? []) as Senal[];
  const esDeHoy = tablero?.fecha === hoyBogota();

  const kpis = [
    { titulo: "Propuestas abiertas", valor: String(propuestas.length), detalle: cop(propuestas.reduce((s, p) => s + p.resumen.subtotalSinIva, 0)) },
    { titulo: "En producción", valor: String(produccion.length), detalle: cop(produccion.reduce((s, p) => s + p.resumen.subtotalSinIva, 0)) },
    { titulo: "Por cerrar", valor: String(porCerrar.length), detalle: `${porCerrar.filter((p) => p.pendientes.length).length} con costos por revisar` },
    { titulo: "Legalizaciones por revisar", valor: String(pendientes.length), detalle: cop(pendientes.reduce((s, x) => s + x.valor, 0)) },
    { titulo: "Conversión de propuestas", valor: decididas.length ? pct(ganadas.length / decididas.length) : "—", detalle: `${ganadas.length} de ${decididas.length} decididas` },
  ];

  return (
    <main className="flex flex-col gap-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="titulo text-2xl">Tablero de la mañana</h1>
          <p className="text-sm text-suave">
            {tablero ? `Revisión del ${fecha(tablero.fecha)}${esDeHoy ? "" : " (no se ha generado la de hoy)"}` : "El agente aún no ha hecho su primera revisión."}
          </p>
        </div>
        <Regenerar />
      </header>

      <section className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {kpis.map((k, i) => (
          <div key={k.titulo} className="tarjeta border-t-4 p-4" style={{ borderTopColor: ["var(--color-primario)", "var(--color-azul)", "var(--color-verde)", "var(--color-alerta)", "var(--color-oscuro)"][i] }}>
            <p className="text-xs font-semibold uppercase tracking-wide text-suave">{k.titulo}</p>
            <p className="titulo mt-1 text-3xl">{k.valor}</p>
            <p className="text-sm text-suave">{k.detalle}</p>
          </div>
        ))}
      </section>

      {tablero?.resumen && (
        <section className="tarjeta border-l-4 border-l-primario p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-primario">Resumen del agente</p>
          <p className="mt-2 leading-relaxed">{tablero.resumen}</p>
        </section>
      )}

      <section className="tarjeta p-4">
        <h2 className="font-semibold">Por gestionar ({senales.length})</h2>
        {senales.length === 0 ? (
          <p className="mt-2 text-sm text-suave">Nada pendiente en la última revisión.</p>
        ) : (
          <ul className="mt-2 divide-y divide-borde">
            {senales.map((s, i) => (
              <li key={i} className="flex gap-3 py-2">
                <span className={`etiqueta shrink-0 ${s.gravedad === "alta" ? "!bg-error/10 !text-error" : s.gravedad === "media" ? "!bg-alerta/10 !text-alerta" : ""}`}>{s.gravedad}</span>
                <div>
                  <a href={`/panel/proyectos/${s.proyecto_id}`} className="font-medium">{s.proyecto}</a>
                  <p className="text-sm text-suave">{s.texto}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
