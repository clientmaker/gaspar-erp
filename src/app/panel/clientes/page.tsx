import Link from "next/link";
import { redirect } from "next/navigation";
import { Building2, Plus } from "lucide-react";
import { Encabezado, Vacio } from "@/components/ui";
import { puede, usuarioActual } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { datosAnalisis } from "@/lib/analisis-datos";
import { cop, pct } from "@/lib/formato";

const ORDEN = { ventas: "Ventas", utilidad: "Utilidad", margen: "Margen", horas: "Horas" } as const;

export default async function Clientes({ searchParams }: { searchParams: Promise<{ q?: string; orden?: string }> }) {
  const u = await usuarioActual();
  if (!puede(u, "verTerceros")) redirect("/panel");
  const { q = "", orden = "ventas" } = await searchParams;
  const verDinero = puede(u, "verPresupuesto");
  const [{ data: clientes }, { filas }] = await Promise.all([
    supabaseAdmin().from("cliente").select("id, nombre, razon_social, nit, dv, tipo, ciudad, creado_en_siigo").order("nombre"),
    datosAnalisis(),
  ]);
  const porId = new Map(filas.map((f) => [f.cliente_id, f]));
  const t = q.trim().toLocaleLowerCase("es");
  const clave = (orden in ORDEN ? orden : "ventas") as keyof typeof ORDEN;
  const valor = (id: string) => {
    const f = porId.get(id);
    if (!f) return -Infinity;
    return clave === "margen" ? f.margen ?? -Infinity : clave === "horas" ? f.horas : f[clave];
  };
  const lista = (clientes ?? [])
    .filter((c) => !t || [c.nombre, c.razon_social, c.nit].some((x) => x?.toLocaleLowerCase("es").includes(t)))
    .sort((a, b) => (verDinero ? valor(b.id) - valor(a.id) : 0) || a.nombre.localeCompare(b.nombre));
  const totalVentas = filas.reduce((s, f) => s + f.ventas, 0);
  const claseA = filas.filter((f) => f.clase === "A" && f.ventas > 0);
  const nuevo = puede(u, "gestionarClientes") && <Link href="/panel/clientes/nuevo" className="btn no-underline"><Plus className="ico" /> Nuevo cliente</Link>;

  return (
    <main className="entrada flex flex-col gap-6">
      <Encabezado
        titulo="Clientes"
        detalle={verDinero && totalVentas > 0 ? `${claseA.length} de ${filas.filter((f) => f.ventas > 0).length} clientes con ventas suman el 80 % de lo vendido` : `${clientes?.length ?? 0} clientes`}
        acciones={nuevo}
      />
      <form className="flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder="Buscar por nombre o NIT" aria-label="Buscar cliente" className="campo w-72 max-w-full" />
        {verDinero && (
          <select name="orden" defaultValue={clave} aria-label="Ordenar por" className="campo w-48">
            {Object.entries(ORDEN).map(([k, t]) => <option key={k} value={k}>Ordenar por {t.toLowerCase()}</option>)}
          </select>
        )}
        <button className="btn-secundario btn">Aplicar</button>
      </form>
      <div className="tarjeta overflow-x-auto">
        {lista.length === 0 ? (
          <Vacio icono={Building2} titulo={clientes?.length ? "Ningún cliente coincide" : "Aún no hay clientes"} texto="Crea cada cliente con su RUT para tener sus datos de facturación." accion={nuevo} />
        ) : (
          <table className="tabla min-w-[60rem]">
            <thead>
              <tr>
                <th>Cliente</th><th className="num">Proyectos</th><th className="num">Cierre</th>
                {verDinero && <><th className="num">Ventas sin IVA</th><th>Participación</th><th className="num">Utilidad</th><th className="num">Margen</th></>}
                <th className="num">Horas</th><th className="num">NPS</th>
              </tr>
            </thead>
            <tbody>
              {lista.map((c) => {
                const f = porId.get(c.id);
                return (
                  <tr key={c.id} className="fila-enlace">
                    <td className="min-w-56">
                      <Link href={`/panel/clientes/${c.id}`} className="font-semibold text-texto no-underline hover:text-primario">{c.nombre}</Link>
                      <div className="text-xs text-suave">{[c.nit ? `NIT ${c.nit}${c.dv ? `-${c.dv}` : ""}` : null, c.tipo].filter(Boolean).join(" · ") || "Sin datos de facturación"}</div>
                    </td>
                    <td className="num">{f ? `${f.ganados}${f.propuestas ? ` + ${f.propuestas} en propuesta` : ""}` : "0"}</td>
                    <td className="num">{f?.tasaCierre != null ? pct(f.tasaCierre) : "—"}</td>
                    {verDinero && (
                      <>
                        <td className="num font-semibold">{f?.ventas ? cop(f.ventas) : "—"}</td>
                        <td className="min-w-40">
                          {f?.ventas ? (
                            <div className="flex items-center gap-2">
                              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-superficie-2"><div className="h-full rounded-full bg-primario" style={{ width: `${f.participacion * 100}%` }} /></div>
                              <span className={`etiqueta ${f.clase === "A" ? "" : "etiqueta-gris"}`} title="Clase A: los clientes que suman el 80 % de las ventas">{f.clase}</span>
                            </div>
                          ) : null}
                        </td>
                        <td className="num">{f?.ventas ? cop(f.utilidad) : "—"}</td>
                        <td className="num">{f?.margen != null ? pct(f.margen) : "—"}</td>
                      </>
                    )}
                    <td className="num">{f?.horas ? f.horas.toLocaleString("es-CO") : "—"}</td>
                    <td className="num">{f?.nps != null ? f.nps : "—"}</td>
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
