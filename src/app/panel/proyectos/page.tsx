import Link from "next/link";
import { FolderOpen, Plus } from "lucide-react";
import Estado from "@/components/estado";
import { Encabezado, Vacio } from "@/components/ui";
import { proyectosConResumen } from "@/lib/datos";
import { puede, usuarioActual } from "@/lib/supabase/server";
import { cop, fecha, pct, rango } from "@/lib/formato";

const FILTROS = [
  { clave: "activos", etiqueta: "Activos", estados: ["borrador", "propuesta", "aprobado", "ejecutado"] },
  { clave: "propuesta", etiqueta: "Propuestas", estados: ["borrador", "propuesta"] },
  { clave: "aprobado", etiqueta: "En producción", estados: ["aprobado"] },
  { clave: "ejecutado", etiqueta: "Por cerrar", estados: ["ejecutado"] },
  { clave: "cerrado", etiqueta: "Cerrados", estados: ["cerrado"] },
  { clave: "perdido", etiqueta: "Perdidos", estados: ["perdido"] },
] as const;

export default async function Proyectos({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  const { ver = "activos" } = await searchParams;
  const filtro = FILTROS.find((f) => f.clave === ver) ?? FILTROS[0];
  const u = await usuarioActual();
  const todos = await proyectosConResumen();
  const en = (f: (typeof FILTROS)[number]) => todos.filter((p) => (f.estados as readonly string[]).includes(p.estado));
  const proyectos = en(filtro);
  const verDinero = puede(u, "verPresupuesto");
  const crea = puede(u, "crearPropuesta");
  const nueva = crea && <Link href="/panel/proyectos/nueva" className="btn no-underline"><Plus className="ico" /> Nueva propuesta</Link>;

  return (
    <main className="entrada flex flex-col gap-6">
      <Encabezado titulo="Proyectos" detalle={`${en(FILTROS[0]).length} activos`} acciones={nueva} />
      <nav className="segmento max-w-full self-start overflow-x-auto">
        {FILTROS.map((f) => (
          <Link key={f.clave} href={`?ver=${f.clave}`} aria-current={f.clave === filtro.clave ? "page" : undefined}>
            {f.etiqueta} <span className="contador">{en(f).length}</span>
          </Link>
        ))}
      </nav>
      <div className="tarjeta overflow-x-auto">
        {proyectos.length === 0 ? (
          <Vacio
            icono={FolderOpen}
            titulo={filtro.clave === "activos" ? "Aún no hay proyectos" : "No hay proyectos en esta vista"}
            texto={filtro.clave === "activos" ? "Cada proyecto empieza con su propuesta. Súbela y la IA arma la ficha y le pregunta al ejecutivo de cuenta lo que falte." : undefined}
            accion={filtro.clave === "activos" ? nueva : undefined}
          />
        ) : (
          <table className="tabla min-w-[56rem]">
            <thead>
              <tr>
                <th>Proyecto</th><th>Cliente</th><th>Estado</th><th>Fechas</th>
                {verDinero && <><th className="num">Valor sin IVA</th><th>Ejecución del costo</th><th className="num">Margen</th></>}
                <th className="num">Por revisar</th>
              </tr>
            </thead>
            <tbody>
              {proyectos.map((p) => {
                const r = p.resumen;
                const ej = r.costoPresupuestado ? Math.min(r.costoReal / r.costoPresupuestado, 1.2) : 0;
                const sobre = r.costoPresupuestado > 0 && r.costoReal > r.costoPresupuestado;
                return (
                  <tr key={p.id} className="fila-enlace">
                    <td className="min-w-48">
                      <Link href={`/panel/proyectos/${p.id}`} className="font-semibold text-texto no-underline hover:text-primario">{p.nombre}</Link>
                      <div className="text-xs text-suave">{p.codigo ?? "Sin código"}{p.comercial ? ` · ${p.comercial}` : ""}</div>
                    </td>
                    <td className="text-sm">{p.cliente ?? "—"}</td>
                    <td className="whitespace-nowrap"><Estado estado={p.estado} /></td>
                    <td className="whitespace-nowrap text-sm text-suave">{rango(p.fecha_inicio, p.fecha_fin)}</td>
                    {verDinero && (
                      <>
                        <td className="num font-semibold">{cop(r.subtotalSinIva)}</td>
                        <td className="min-w-36">
                          {r.costoPresupuestado ? (
                            <>
                              <div className="h-1.5 overflow-hidden rounded-full bg-superficie-2">
                                <div className={`h-full rounded-full ${sobre ? "bg-error" : "bg-primario"}`} style={{ width: `${(ej / 1.2) * 100}%` }} />
                              </div>
                              <p className={`mt-1 text-xs tabular-nums ${sobre ? "font-semibold text-error" : "text-suave"}`}>{cop(r.costoReal)} de {cop(r.costoPresupuestado)}</p>
                            </>
                          ) : <span className="text-xs text-suave">Sin costos presupuestados</span>}
                        </td>
                        <td className="num">{r.costoReal ? pct(r.margenReal) : "—"}</td>
                      </>
                    )}
                    <td className="num">{p.pendientes.length ? <span className="contador">{p.pendientes.length}</span> : ""}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </main>
  );
}
