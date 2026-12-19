import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus, Truck } from "lucide-react";
import { Encabezado, Vacio } from "@/components/ui";
import { puede, usuarioActual } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { cop } from "@/lib/formato";

export default async function Proveedores({ searchParams }: { searchParams: Promise<{ q?: string; categoria?: string }> }) {
  const u = await usuarioActual();
  if (!puede(u, "verTerceros")) redirect("/panel");
  const { q = "", categoria = "" } = await searchParams;
  const sb = supabaseAdmin();
  const [{ data: provs }, { data: cats }, { data: ocs }, { data: costos }, { data: docs }] = await Promise.all([
    sb.from("proveedor").select("id, razon_social, nombre_comercial, nit, dv, ciudad, categoria_id, creado_en_siigo, activo, banco, numero_cuenta").order("razon_social"),
    sb.from("categoria_proveedor").select("id, nombre").order("nombre"),
    sb.from("orden_compra").select("proveedor_id, proyecto_id, orden_compra_item(valor_total)").eq("estado", "emitida").not("proveedor_id", "is", null),
    sb.from("costo").select("proveedor_id, valor").eq("estado", "aprobado").not("proveedor_id", "is", null),
    sb.from("documento_tercero").select("proveedor_id, tipo").not("proveedor_id", "is", null),
  ]);
  const cat = new Map((cats ?? []).map((c) => [c.id, c.nombre]));
  const comprometido = new Map<string, number>();
  const proyectos = new Map<string, Set<string>>();
  for (const o of ocs ?? []) {
    const v = (o.orden_compra_item as { valor_total: number }[]).reduce((s, i) => s + Number(i.valor_total), 0);
    comprometido.set(o.proveedor_id!, (comprometido.get(o.proveedor_id!) ?? 0) + v);
    proyectos.set(o.proveedor_id!, (proyectos.get(o.proveedor_id!) ?? new Set()).add(o.proyecto_id));
  }
  const facturado = new Map<string, number>();
  for (const c of costos ?? []) facturado.set(c.proveedor_id!, (facturado.get(c.proveedor_id!) ?? 0) + Number(c.valor));
  const tiene = (id: string, tipo: string) => (docs ?? []).some((d) => d.proveedor_id === id && d.tipo === tipo);

  const t = q.trim().toLocaleLowerCase("es");
  const lista = (provs ?? []).filter((p) =>
    (!categoria || String(p.categoria_id) === categoria) &&
    (!t || [p.razon_social, p.nombre_comercial, p.nit].some((x) => x?.toLocaleLowerCase("es").includes(t))),
  );
  const crea = puede(u, "gestionarProveedores");
  const nuevo = crea && <Link href="/panel/proveedores/nuevo" className="btn no-underline"><Plus className="ico" /> Nuevo proveedor</Link>;

  return (
    <main className="entrada flex flex-col gap-6">
      <Encabezado titulo="Proveedores" detalle={`${(provs ?? []).filter((p) => p.activo).length} activos`} acciones={nuevo} />
      <form className="flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder="Buscar por nombre o NIT" aria-label="Buscar proveedor" className="campo w-72 max-w-full" />
        <select name="categoria" defaultValue={categoria} aria-label="Categoría" className="campo w-64 max-w-full">
          <option value="">Todas las categorías</option>
          {(cats ?? []).map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
        </select>
        <button className="btn-secundario btn">Filtrar</button>
      </form>
      <div className="tarjeta overflow-x-auto">
        {lista.length === 0 ? (
          <Vacio icono={Truck} titulo={provs?.length ? "Ningún proveedor coincide" : "Aún no hay proveedores"}
            texto={provs?.length ? undefined : "Crea cada proveedor con su RUT: la IA llena los datos y quedan listos para las órdenes de compra."} accion={provs?.length ? undefined : nuevo} />
        ) : (
          <table className="tabla min-w-[56rem]">
            <thead>
              <tr><th>Proveedor</th><th>NIT</th><th>Categoría</th><th>Documentos</th><th className="num">Proyectos</th><th className="num">En órdenes</th><th className="num">Facturado</th></tr>
            </thead>
            <tbody>
              {lista.map((p) => (
                <tr key={p.id} className="fila-enlace">
                  <td className="min-w-56">
                    <Link href={`/panel/proveedores/${p.id}`} className="font-semibold text-texto no-underline hover:text-primario">{p.nombre_comercial || p.razon_social}</Link>
                    <div className="text-xs text-suave">{p.nombre_comercial ? p.razon_social : p.ciudad ?? ""}{!p.activo ? " · Inactivo" : ""}</div>
                  </td>
                  <td className="whitespace-nowrap text-sm tabular-nums">{p.nit ? `${p.nit}${p.dv ? `-${p.dv}` : ""}` : "—"}</td>
                  <td className="text-sm">{p.categoria_id ? cat.get(p.categoria_id) : "—"}</td>
                  <td className="whitespace-nowrap">
                    {tiene(p.id, "rut") ? <span className="etiqueta etiqueta-verde">RUT</span> : <span className="etiqueta etiqueta-gris">Falta RUT</span>}{" "}
                    {tiene(p.id, "certificacion_bancaria") || p.numero_cuenta ? <span className="etiqueta etiqueta-verde">Banco</span> : <span className="etiqueta etiqueta-gris">Falta banco</span>}{" "}
                    {p.creado_en_siigo && <span className="etiqueta etiqueta-azul">En Siigo</span>}
                  </td>
                  <td className="num">{proyectos.get(p.id)?.size ?? 0}</td>
                  <td className="num">{cop(comprometido.get(p.id) ?? 0)}</td>
                  <td className="num">{cop(facturado.get(p.id) ?? 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </main>
  );
}
