import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Clock, Percent, Smile, TrendingUp } from "lucide-react";
import { Encabezado, Indicador, Seccion } from "@/components/ui";
import Estado from "@/components/estado";
import TerceroForm from "@/components/tercero-form";
import { sociosPosibles } from "@/lib/socio";
import DocumentosTercero, { type Documento } from "@/components/documentos-tercero";
import ContactosCliente, { type Contacto } from "@/components/contactos-cliente";
import { puede, usuarioActual } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { TIPOS_DOCUMENTO } from "@/lib/terceros";
import { datosAnalisis } from "@/lib/analisis-datos";
import { utilidadProyecto } from "@/lib/analisis";
import { cop, hoyBogota, pct, rango } from "@/lib/formato";

export default async function Cliente({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const u = await usuarioActual();
  if (!puede(u, "verTerceros")) redirect("/panel");
  const sb = supabaseAdmin();
  const { data: c } = await sb.from("cliente").select("*").eq("id", id).maybeSingle();
  if (!c) notFound();
  const verDocs = puede(u, "verDocumentosTerceros");
  const verDinero = puede(u, "verPresupuesto");
  const edita = puede(u, "gestionarClientes");
  const [{ data: contactos }, { data: docs }, { filas, proyectos }] = await Promise.all([
    sb.from("contacto_cliente").select("id, nombre, cargo, correo, celular, principal").eq("cliente_id", id).order("principal", { ascending: false }).order("nombre"),
    verDocs ? sb.from("documento_tercero").select("id, tipo, nombre, archivo_path, vence, creado_en").eq("cliente_id", id).order("creado_en", { ascending: false }) : Promise.resolve({ data: [] }),
    datosAnalisis(),
  ]);
  const f = filas.find((x) => x.cliente_id === id);
  const suyos = proyectos.filter((p) => p.cliente_id === id).sort((a, b) => (b.fecha_inicio ?? b.creado_en).localeCompare(a.fecha_inicio ?? a.creado_en));
  const inicial = Object.fromEntries(Object.entries(c).map(([k, v]) => [k, typeof v === "boolean" ? v : v == null ? "" : String(v)]));
  const posicion = f ? filas.indexOf(f) + 1 : null;

  return (
    <main className="entrada flex flex-col gap-6">
      <Encabezado
        ruta={[{ texto: "Clientes", href: "/panel/clientes" }, { texto: c.nombre }]}
        titulo={c.nombre}
        detalle={[c.razon_social && c.razon_social !== c.nombre ? c.razon_social : null, c.nit ? `NIT ${c.nit}${c.dv ? `-${c.dv}` : ""}` : "Sin NIT", c.tipo].filter(Boolean).join(" · ")}
      />
      {verDinero && f && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Indicador icono={TrendingUp} titulo="Ventas sin IVA" valor={cop(f.ventas)} detalle={f.ventas ? `${pct(f.participacion)} del total · puesto ${posicion} · clase ${f.clase}` : "Aún sin proyectos ganados"} />
          <Indicador icono={Percent} titulo="Margen" valor={f.margen != null ? pct(f.margen) : "—"} detalle={`${cop(f.utilidad)} de utilidad`} tono="verde" />
          <Indicador icono={Clock} titulo="Horas del equipo" valor={f.horas ? f.horas.toLocaleString("es-CO") : "—"} detalle={f.costoHoras ? `${cop(f.costoHoras)} en tiempo · utilidad después de horas ${cop(f.utilidadNeta)}` : "Sin horas registradas"} tono="azul" />
          <Indicador icono={Smile} titulo="Satisfacción (NPS)" valor={f.nps != null ? String(f.nps) : "—"} detalle={f.respuestas ? `${f.respuestas} respuestas` : "Sin encuestas respondidas"} tono="ambar" />
        </div>
      )}
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,28rem)]">
        <div className="flex flex-col gap-6">
          <Seccion titulo="Proyectos" detalle={f ? `${f.ganados} ganados · ${f.propuestas} en propuesta · ${f.perdidos} perdidos${f.tasaCierre != null ? ` · cierre ${pct(f.tasaCierre)}` : ""}` : "Sin proyectos"} sinRelleno>
            {suyos.length === 0 ? <p className="px-5 py-6 text-sm text-suave">Aún no tiene proyectos.</p> : (
              <div className="overflow-x-auto">
                <table className="tabla tabla-compacta min-w-[40rem]">
                  <thead><tr><th>Proyecto</th><th>Estado</th><th>Fechas</th>{verDinero && <><th className="num">Ventas</th><th className="num">Utilidad</th></>}</tr></thead>
                  <tbody>
                    {suyos.map((p) => (
                      <tr key={p.id}>
                        <td><Link href={`/panel/proyectos/${p.id}`} className="font-semibold">{p.nombre}</Link><div className="text-xs text-suave">{p.codigo ?? "Sin código"}</div></td>
                        <td><Estado estado={p.estado} /></td>
                        <td className="whitespace-nowrap text-sm text-suave">{rango(p.fecha_inicio, p.fecha_fin)}</td>
                        {verDinero && (
                          <>
                            <td className="num">{cop(p.resumen.subtotalSinIva)}</td>
                            <td className="num">{["aprobado", "ejecutado", "cerrado"].includes(p.estado) ? cop(utilidadProyecto({ cliente_id: id, cliente: null, estado: p.estado, ventas: p.resumen.subtotalSinIva, costoReal: p.resumen.costoReal, costoPresupuestado: p.resumen.costoPresupuestado })) : "—"}</td>
                          </>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Seccion>
          {edita && <TerceroForm tipo="cliente" id={id} inicial={inicial} socios={await sociosPosibles()} />}
        </div>
        <div className="flex flex-col gap-6">
          <Seccion titulo="Contactos" sinRelleno>
            <ContactosCliente clienteId={id} contactos={(contactos ?? []) as Contacto[]} edita={edita} />
          </Seccion>
          {verDocs && (
            <Seccion titulo="Documentos" detalle="RUT, cámara de comercio, contratos y pólizas con su vencimiento." sinRelleno>
              <DocumentosTercero url={`/api/clientes/${id}/documentos`} documentos={(docs ?? []) as Documento[]} tipos={TIPOS_DOCUMENTO} hoy={hoyBogota()} puedeVer={verDocs} puedeSubir={edita} />
            </Seccion>
          )}
        </div>
      </div>
    </main>
  );
}
