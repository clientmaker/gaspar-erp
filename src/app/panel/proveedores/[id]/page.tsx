import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Encabezado, Seccion } from "@/components/ui";
import TerceroForm from "@/components/tercero-form";
import DocumentosTercero, { type Documento } from "@/components/documentos-tercero";
import { puede, usuarioActual } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { TIPOS_DOCUMENTO } from "@/lib/terceros";
import { codigoOrden } from "@/lib/ordenes";
import { cop, fecha, hoyBogota } from "@/lib/formato";

export default async function Proveedor({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const u = await usuarioActual();
  if (!puede(u, "verTerceros")) redirect("/panel");
  const sb = supabaseAdmin();
  const { data: p } = await sb.from("proveedor").select("*").eq("id", id).maybeSingle();
  if (!p) notFound();
  const verDocs = puede(u, "verDocumentosTerceros");
  const [{ data: cats }, { data: docs }, { data: ocs }, { data: costos }] = await Promise.all([
    sb.from("categoria_proveedor").select("id, nombre").order("nombre"),
    verDocs ? sb.from("documento_tercero").select("id, tipo, nombre, archivo_path, vence, creado_en").eq("proveedor_id", id).order("creado_en", { ascending: false }) : Promise.resolve({ data: [] }),
    sb.from("orden_compra").select("id, numero, estado, numero_siigo, emitida_en, creado_en, proyecto:proyecto_id(id, nombre, codigo), orden_compra_item(valor_total)").eq("proveedor_id", id).neq("estado", "borrador").order("numero", { ascending: false }),
    sb.from("costo").select("id, fecha, documento, concepto, valor, estado, proyecto:proyecto_id(id, nombre)").eq("proveedor_id", id).neq("estado", "rechazado").order("fecha", { ascending: false }).limit(50),
  ]);
  const edita = puede(u, "gestionarProveedores");
  const inicial = Object.fromEntries(Object.entries(p).map(([k, v]) => [k, typeof v === "boolean" ? v : v == null ? "" : String(v)]));
  const totalOc = (ocs ?? []).filter((o) => o.estado === "emitida").reduce((s, o) => s + (o.orden_compra_item as { valor_total: number }[]).reduce((a, i) => a + Number(i.valor_total), 0), 0);
  const totalFact = (costos ?? []).filter((c) => c.estado === "aprobado").reduce((s, c) => s + Number(c.valor), 0);
  type Proy = { id: string; nombre: string; codigo?: string | null } | null;

  return (
    <main className="entrada flex flex-col gap-6">
      <Encabezado
        ruta={[{ texto: "Proveedores", href: "/panel/proveedores" }, { texto: p.nombre_comercial || p.razon_social }]}
        titulo={p.nombre_comercial || p.razon_social}
        detalle={`${p.nit ? `NIT ${p.nit}${p.dv ? `-${p.dv}` : ""}` : "Sin NIT"} · ${cop(totalOc)} en órdenes emitidas · ${cop(totalFact)} facturado`}
      />
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,28rem)]">
        {edita ? <TerceroForm tipo="proveedor" id={id} inicial={inicial} categorias={cats ?? []} /> : (
          <Seccion titulo="Datos">
            <dl className="grid gap-3 p-5 text-sm sm:grid-cols-2">
              {[["Razón social", p.razon_social], ["Ciudad", p.ciudad], ["Teléfono", p.telefono], ["Correo", p.correo], ["Contacto", p.contacto]].map(([k, v]) => (
                <div key={k}><dt className="text-suave">{k}</dt><dd className="font-medium">{v || "—"}</dd></div>
              ))}
            </dl>
          </Seccion>
        )}
        <div className="flex flex-col gap-6">
          {verDocs && (
            <Seccion titulo="Documentos" detalle="RUT, certificación bancaria, cámara de comercio y pólizas." sinRelleno>
              <DocumentosTercero url={`/api/proveedores/${id}/documentos`} documentos={(docs ?? []) as Documento[]} tipos={TIPOS_DOCUMENTO} hoy={hoyBogota()} puedeVer={verDocs} puedeSubir={edita} />
            </Seccion>
          )}
          <Seccion titulo="Órdenes de compra" sinRelleno>
            {(ocs ?? []).length === 0 ? <p className="px-5 py-6 text-sm text-suave">Aún no tiene órdenes emitidas.</p> : (
              <table className="tabla tabla-compacta">
                <thead><tr><th>Orden</th><th>Proyecto</th><th className="num">Valor</th></tr></thead>
                <tbody>
                  {(ocs ?? []).map((o) => {
                    const pr = o.proyecto as unknown as Proy;
                    return (
                      <tr key={o.id}>
                        <td className="whitespace-nowrap"><Link href={`/oc/${o.id}`} className="font-semibold">{codigoOrden(o.numero)}</Link>{o.estado === "anulada" && <span className="etiqueta etiqueta-gris ml-1">Anulada</span>}<div className="text-xs text-suave">{fecha(o.emitida_en ?? o.creado_en)}</div></td>
                        <td className="text-sm">{pr ? <Link href={`/panel/proyectos/${pr.id}?tab=ordenes`}>{pr.nombre}</Link> : "—"}</td>
                        <td className="num">{cop((o.orden_compra_item as { valor_total: number }[]).reduce((a, i) => a + Number(i.valor_total), 0))}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </Seccion>
          <Seccion titulo="Facturas y gastos" detalle="Últimos 50 registrados a su nombre." sinRelleno>
            {(costos ?? []).length === 0 ? <p className="px-5 py-6 text-sm text-suave">Aún no hay facturas a su nombre.</p> : (
              <table className="tabla tabla-compacta">
                <thead><tr><th>Factura</th><th>Proyecto</th><th className="num">Valor</th></tr></thead>
                <tbody>
                  {(costos ?? []).map((c) => {
                    const pr = c.proyecto as unknown as Proy;
                    return (
                      <tr key={c.id}>
                        <td><span className="font-medium">{c.documento ?? c.concepto}</span>{c.estado === "pendiente" && <span className="etiqueta ml-1">Por revisar</span>}<div className="text-xs text-suave">{fecha(c.fecha)}</div></td>
                        <td className="text-sm">{pr ? <Link href={`/panel/proyectos/${pr.id}?tab=costos`}>{pr.nombre}</Link> : "—"}</td>
                        <td className="num">{cop(c.valor)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </Seccion>
        </div>
      </div>
    </main>
  );
}
