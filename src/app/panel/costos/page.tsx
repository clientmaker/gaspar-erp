import Link from "next/link";
import { redirect } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { puede, usuarioActual } from "@/lib/supabase/server";
import { categorias } from "@/lib/datos";
import { configSiigo, costosExportables } from "@/lib/datos-siigo";
import { filasSiigo } from "@/lib/siigo";
import { cop } from "@/lib/formato";
import RevisionCosto from "@/components/revision-costo";
import { avisosTope } from "@/lib/sobrecosto";
import Exportar from "./exportar";
import { Encabezado, Indicador, Seccion, Vacio } from "@/components/ui";
import { CheckCircle2, ClipboardCheck, FileSpreadsheet, History, ShoppingCart } from "lucide-react";
import { codigoOrden, ordenes, provisionVigente } from "@/lib/ordenes";

export default async function Costos() {
  const u = (await usuarioActual())!;
  const revisa = puede(u, "revisarCostos");
  const exporta = puede(u, "exportarSiigo");
  if (!revisa && !exporta) redirect("/panel");
  const sb = supabaseAdmin();

  const [{ data: pendientes }, cats, exportables, config, { data: lotes }] = await Promise.all([
    sb.from("costo")
      .select("*, proyecto(codigo, nombre), registrador:usuario!costo_registrado_por_fkey(nombre), autorizo:usuario!costo_autorizado_por_fkey(nombre)")
      .eq("estado", "pendiente").order("creado_en"),
    categorias(),
    exporta ? costosExportables() : Promise.resolve([]),
    configSiigo(),
    sb.from("exportacion_siigo").select("id, filas, creado_en, usuario(nombre)").order("creado_en", { ascending: false }).limit(10),
  ]);

  // Provisiones: lo que falta por facturar de las órdenes emitidas en proyectos abiertos.
  const [emitidas, { data: abiertos }] = await Promise.all([
    ordenes({ estado: "emitida" }),
    sb.from("proyecto").select("id, codigo, nombre").in("estado", ["aprobado", "ejecutado"]),
  ]);
  const nombreProyecto = new Map((abiertos ?? []).map((p) => [p.id, [p.codigo, p.nombre].filter(Boolean).join(" ")]));
  const provisiones = emitidas.filter((o) => nombreProyecto.has(o.proyecto_id) && provisionVigente(o) > 0);
  const totalProvision = provisiones.reduce((s, o) => s + provisionVigente(o), 0);

  const avisos = revisa ? await avisosTope((pendientes ?? []).map((c) => ({ id: c.id, proyecto_id: c.proyecto_id, partida_id: c.partida_id, valor: +c.valor }))) : new Map();

  // Vista previa: qué costos quedarían por fuera y por qué. El consecutivo se pide al exportar.
  const tipos = [...new Set(exportables.map((c) => config[c.origen]?.tipo_comprobante).filter(Boolean))] as string[];
  const previa = filasSiigo(exportables, config, Object.fromEntries(tipos.map((t) => [t, 1])));
  const motivos = new Map(previa.errores.map((e) => [e.id, e.motivo]));

  const totalExportable = exportables.reduce((s, c) => s + c.valor, 0);
  return (
    <main className="entrada flex flex-col gap-6">
      <Encabezado titulo="Costos" detalle="Revisa las legalizaciones del equipo y exporta los comprobantes aprobados a contabilidad." acciones={exporta ? <div className="flex flex-wrap gap-2"><Link href="/panel/costos/cierre-mensual" className="btn btn-secundario no-underline">Cierre del mes</Link><Link href="/panel/costos/conciliacion" className="btn btn-secundario no-underline">Conciliar con contabilidad</Link></div> : undefined} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {revisa && <Indicador icono={ClipboardCheck} tono="azul" titulo="Por revisar" valor={String(pendientes?.length ?? 0)} detalle={cop((pendientes ?? []).reduce((s, c) => s + +c.valor, 0))} />}
        {exporta && <Indicador icono={FileSpreadsheet} tono="morado" titulo="Listos para exportar" valor={String(previa.incluidos.length)} detalle={`${exportables.length} aprobados · ${cop(totalExportable)}`} />}
        <Indicador icono={ShoppingCart} tono="verde" titulo="Por facturar" valor={cop(totalProvision)} detalle={`${provisiones.length} ${provisiones.length === 1 ? "orden emitida" : "órdenes emitidas"} con saldo`} />
        {exporta && <Indicador icono={History} tono="oscuro" titulo="Exportaciones" valor={String(lotes?.length ?? 0)} detalle="Últimas 10" />}
      </div>

      {revisa && (
        <Seccion sinRelleno titulo="Legalizaciones por revisar" detalle="Para asignar la partida del presupuesto, abre el costo desde el proyecto.">
          {!pendientes?.length ? <Vacio icono={CheckCircle2} titulo="Nada pendiente" texto="No hay legalizaciones pendientes de revisión." /> : (
            <div className="overflow-x-auto">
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
                          motivo_rechazo: c.motivo_rechazo, exportado: false, cargo: c.cargo,
                          tarjeta: c.origen === "tarjeta" ? [c.tarjeta_titular && `tarjeta de ${c.tarjeta_titular}`, (c.autorizo as unknown as { nombre: string } | null)?.nombre && `autorizó ${(c.autorizo as unknown as { nombre: string }).nombre}`].filter(Boolean).join(", ") || null : null,
                          registrador: (c.registrador as unknown as { nombre: string } | null)?.nombre ?? null,
                          proyecto: p ? [p.codigo, p.nombre].filter(Boolean).join(" ") : undefined,
                          aviso: avisos.get(c.id) ?? null,
                        }}
                      />
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Seccion>
      )}

      {provisiones.length > 0 && (
        <Seccion sinRelleno titulo="Provisiones de costo" detalle={`Órdenes de compra emitidas que aún no se han facturado completas · ${cop(totalProvision)}`}>
          <div className="overflow-x-auto">
            <table className="tabla min-w-[800px]">
              <thead><tr><th>Proyecto</th><th>Orden</th><th>Proveedor</th><th className="num">Valor</th><th className="num">Facturado</th><th className="num">Por facturar</th></tr></thead>
              <tbody>
                {provisiones.map((o) => (
                  <tr key={o.id}>
                    <td><Link href={`/panel/proyectos/${o.proyecto_id}?tab=ordenes`}>{nombreProyecto.get(o.proyecto_id)}</Link></td>
                    <td className="whitespace-nowrap tabular-nums">{codigoOrden(o.numero)}{o.numero_siigo ? <span className="text-suave"> · Siigo {o.numero_siigo}</span> : ""}</td>
                    <td>{o.proveedor}</td>
                    <td className="num">{cop(o.cruce.valor)}</td>
                    <td className="num">{cop(o.cruce.facturado)}</td>
                    <td className="num font-semibold text-primario">{cop(o.cruce.saldo)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Seccion>
      )}

      {exporta && (
        <Seccion sinRelleno titulo="Exportar a contabilidad"
          detalle={`${exportables.length} costos aprobados sin exportar · ${cop(totalExportable)}${previa.errores.length ? ` · ${previa.errores.length} no están listos y quedan por fuera` : ""}`}>
          {exportables.length === 0 ? <Vacio icono={FileSpreadsheet} titulo="Nada por exportar" texto="Aquí aparecen los costos aprobados hasta que se exportan a contabilidad." /> : (
            <>
              <div className="overflow-x-auto">
                <table className="tabla min-w-[800px]">
                  <thead><tr><th>Fecha</th><th>Proyecto</th><th>Concepto</th><th className="num">Valor</th><th>Estado</th></tr></thead>
                  <tbody>
                    {exportables.map((c) => (
                      <tr key={c.id}>
                        <td className="whitespace-nowrap text-suave">{c.fecha}</td><td>{c.proyecto}</td><td>{c.concepto}{c.proveedor ? <span className="text-suave"> · {c.proveedor}</span> : ""}</td>
                        <td className="num font-semibold">{cop(c.valor)}</td>
                        <td>{motivos.has(c.id) ? <span className="text-sm text-error">{(m => m.charAt(0).toUpperCase() + m.slice(1))(motivos.get(c.id)!)}</span> : <span className="etiqueta etiqueta-verde">Listo</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="border-t border-borde p-5"><Exportar tipos={tipos} listos={previa.incluidos.length} /></div>
            </>
          )}
          {!!lotes?.length && (
            <div className="border-t border-borde p-5 text-sm">
              <p className="font-semibold">Últimas exportaciones</p>
              <ul className="mt-2 divide-y divide-borde text-suave">
                {lotes.map((l) => <li key={l.id} className="flex justify-between py-1.5"><span>{new Date(l.creado_en).toLocaleString("es-CO", { timeZone: "America/Bogota" })}</span><span>{l.filas} líneas · {(l.usuario as unknown as { nombre: string } | null)?.nombre ?? ""}</span></li>)}
              </ul>
            </div>
          )}
        </Seccion>
      )}
    </main>
  );
}
