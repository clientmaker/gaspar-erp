import Estado from "@/components/estado";
import { Plus } from "lucide-react";
import { proyectosConResumen } from "@/lib/datos";
import { puede, usuarioActual } from "@/lib/supabase/server";
import { cop, fecha, pct } from "@/lib/formato";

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
  const proyectos = await proyectosConResumen([...filtro.estados]);
  const verDinero = puede(u, "verPresupuesto");

  return (
    <main className="flex flex-col gap-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="titulo text-2xl">Proyectos</h1>
        {puede(u, "crearPropuesta") && <a href="/panel/proyectos/nueva" className="btn no-underline"><Plus className="ico" /> Nueva propuesta</a>}
      </header>
      <nav className="flex flex-wrap gap-2">
        {FILTROS.map((f) => (
          <a key={f.clave} href={`?ver=${f.clave}`} className={`etiqueta no-underline ${f.clave === filtro.clave ? "!bg-primario !text-primario-texto" : ""}`}>{f.etiqueta}</a>
        ))}
      </nav>
      <div className="tarjeta overflow-x-auto">
        <table className="tabla">
          <thead>
            <tr>
              <th>Proyecto</th><th>Cliente</th><th>Estado</th><th>Fechas</th>
              {verDinero && <><th className="num">Valor sin IVA</th><th className="num">Costo real / presup.</th><th className="num">Rentab. real</th></>}
              <th className="num">Por revisar</th>
            </tr>
          </thead>
          <tbody>
            {proyectos.length === 0 && (
              <tr><td colSpan={8} className="py-6 text-center text-suave">No hay proyectos en esta vista.</td></tr>
            )}
            {proyectos.map((p) => (
              <tr key={p.id}>
                <td>
                  <a href={`/panel/proyectos/${p.id}`} className="font-medium">{p.nombre}</a>
                  <div className="text-xs text-suave">{p.codigo ?? "Sin código"}{p.comercial ? ` · ${p.comercial}` : ""}</div>
                </td>
                <td>{p.cliente ?? "—"}</td>
                <td><Estado estado={p.estado} /></td>
                <td className="whitespace-nowrap text-sm">{fecha(p.fecha_inicio)}{p.fecha_fin && p.fecha_fin !== p.fecha_inicio ? ` – ${fecha(p.fecha_fin)}` : ""}</td>
                {verDinero && (
                  <>
                    <td className="num">{cop(p.resumen.subtotalSinIva)}</td>
                    <td className={`num ${p.resumen.costoReal > p.resumen.costoPresupuestado && p.resumen.costoPresupuestado > 0 ? "font-semibold text-error" : ""}`}>
                      {cop(p.resumen.costoReal)} / {cop(p.resumen.costoPresupuestado)}
                    </td>
                    <td className="num">{p.resumen.costoReal ? pct(p.resumen.margenReal) : "—"}</td>
                  </>
                )}
                <td className="num">{p.pendientes.length || ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
