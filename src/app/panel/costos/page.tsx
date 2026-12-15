import { redirect } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { puede, usuarioActual } from "@/lib/supabase/server";
import { categorias } from "@/lib/datos";
import { configSiigo, costosExportables } from "@/lib/datos-siigo";
import { filasSiigo } from "@/lib/siigo";
import { cop } from "@/lib/formato";
import RevisionCosto from "@/components/revision-costo";
import Exportar from "./exportar";

export default async function Costos() {
  const u = (await usuarioActual())!;
  const revisa = puede(u, "revisarCostos");
  const exporta = puede(u, "exportarSiigo");
  if (!revisa && !exporta) redirect("/panel");
  const sb = supabaseAdmin();

  const [{ data: pendientes }, cats, exportables, config, { data: lotes }] = await Promise.all([
    sb.from("costo")
      .select("*, proyecto(codigo, nombre), registrador:usuario!costo_registrado_por_fkey(nombre)")
      .eq("estado", "pendiente").order("creado_en"),
    categorias(),
    exporta ? costosExportables() : Promise.resolve([]),
    configSiigo(),
    sb.from("exportacion_siigo").select("id, filas, creado_en, usuario(nombre)").order("creado_en", { ascending: false }).limit(10),
  ]);

  // Vista previa: qué costos quedarían por fuera y por qué. El consecutivo se pide al exportar.
  const tipos = [...new Set(exportables.map((c) => config[c.origen]?.tipo_comprobante).filter(Boolean))] as string[];
  const previa = filasSiigo(exportables, config, Object.fromEntries(tipos.map((t) => [t, 1])));
  const motivos = new Map(previa.errores.map((e) => [e.id, e.motivo]));

  return (
    <main className="flex flex-col gap-5">
      <h1 className="text-2xl font-bold">Costos y Siigo</h1>

      {revisa && (
        <section className="tarjeta p-4">
          <h2 className="font-semibold">Legalizaciones por revisar ({pendientes?.length ?? 0})</h2>
          {!pendientes?.length ? <p className="mt-2 text-sm text-suave">No hay nada pendiente.</p> : (
            <div className="mt-3 overflow-x-auto">
              <table className="tabla min-w-[900px]">
                <thead><tr><th>Fecha</th><th>Concepto</th><th>Proveedor</th><th>Clasificación</th><th className="num">Valor</th><th /></tr></thead>
                <tbody>
                  {pendientes.map((c) => {
                    const p = c.proyecto as { codigo: string | null; nombre: string } | null;
                    return (
                      <RevisionCosto
                        key={c.id}
                        categorias={cats}
                        puedeRevisar
                        c={{
                          id: c.id, origen: c.origen, estado: c.estado, fecha: c.fecha, proveedor: c.proveedor, nit: c.nit, documento: c.documento,
                          concepto: c.concepto, valor: +c.valor, partida_id: c.partida_id, categoria_id: c.categoria_id, soporte_path: c.soporte_path,
                          motivo_rechazo: c.motivo_rechazo, exportado: false,
                          registrador: (c.registrador as unknown as { nombre: string } | null)?.nombre ?? null,
                          proyecto: p ? [p.codigo, p.nombre].filter(Boolean).join(" ") : undefined,
                        }}
                      />
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <p className="mt-2 text-xs text-suave">Para asignar la partida del presupuesto, abre el costo desde el proyecto.</p>
        </section>
      )}

      {exporta && (
        <section className="tarjeta p-4">
          <h2 className="font-semibold">Exportar a Siigo</h2>
          <p className="mt-1 text-sm text-suave">
            {exportables.length} costos aprobados sin exportar · {cop(exportables.reduce((s, c) => s + c.valor, 0))}.
            {previa.errores.length > 0 && ` ${previa.errores.length} no están listos y quedarán por fuera.`}
          </p>
          {exportables.length > 0 && (
            <>
              <div className="mt-3 overflow-x-auto">
                <table className="tabla min-w-[800px]">
                  <thead><tr><th>Fecha</th><th>Proyecto</th><th>Concepto</th><th className="num">Valor</th><th>Estado</th></tr></thead>
                  <tbody>
                    {exportables.map((c) => (
                      <tr key={c.id}>
                        <td>{c.fecha}</td><td>{c.proyecto}</td><td>{c.concepto}{c.proveedor ? ` · ${c.proveedor}` : ""}</td>
                        <td className="num">{cop(c.valor)}</td>
                        <td className={motivos.has(c.id) ? "text-sm text-red-700" : "text-sm"}>{motivos.get(c.id) ?? "Listo"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Exportar tipos={tipos} listos={previa.incluidos.length} />
            </>
          )}
          {!!lotes?.length && (
            <div className="mt-4 text-sm">
              <p className="font-semibold">Últimas exportaciones</p>
              <ul className="mt-1 space-y-0.5 text-suave">
                {lotes.map((l) => <li key={l.id}>{new Date(l.creado_en).toLocaleString("es-CO", { timeZone: "America/Bogota" })} · {l.filas} líneas · {(l.usuario as unknown as { nombre: string } | null)?.nombre ?? ""}</li>)}
              </ul>
            </div>
          )}
        </section>
      )}
    </main>
  );
}
