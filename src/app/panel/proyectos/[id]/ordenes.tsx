"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { FileText, Printer, RefreshCw, ShoppingCart } from "lucide-react";
import { enviar } from "@/lib/cliente";
import { cop } from "@/lib/formato";
import { Seccion, Vacio } from "@/components/ui";
import type { Orden } from "@/lib/ordenes";

const ESTADO: Record<Orden["estado"], [string, string]> = {
  borrador: ["Borrador", "etiqueta-gris"],
  emitida: ["Emitida", "etiqueta-verde"],
  anulada: ["Anulada", "etiqueta-oscuro"],
};
const lista = (xs: string[]) => { const u = [...new Set(xs)]; return u.length > 5 ? `${u.slice(0, 5).join(", ")} y ${u.length - 5} más` : u.join(", "); };
const codigo = (n: number) => `OC-${String(n).padStart(4, "0")}`;

export default function Ordenes(props: { proyectoId: string; enProduccion: boolean; ordenes: Orden[]; puedeGestionar: boolean; sinOrden: string[] }) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);
  const vigentes = props.ordenes.filter((o) => o.estado !== "anulada");
  const emitidas = vigentes.filter((o) => o.estado === "emitida");
  const comprometido = emitidas.reduce((s, o) => s + o.cruce.valor, 0);
  const facturado = emitidas.reduce((s, o) => s + o.cruce.facturado, 0);
  const porFacturar = emitidas.reduce((s, o) => s + o.cruce.saldo, 0);
  const borradores = vigentes.length - emitidas.length;

  async function accion(clave: string, fn: () => Promise<unknown>, ok?: string | ((r: unknown) => { ok: boolean; texto: string })) {
    setOcupado(clave);
    setAviso(null);
    try {
      const r = await fn();
      if (typeof ok === "string") setAviso({ ok: true, texto: ok });
      else if (ok) setAviso(ok(r));
      router.refresh();
    } catch (e) {
      setAviso({ ok: false, texto: (e as Error).message });
    } finally {
      setOcupado(null);
    }
  }

  const generar = () => accion(
    "generar",
    () => enviar(`/api/proyectos/${props.proyectoId}/ordenes`, "POST"),
    (x) => {
      const r = x as { creadas: number; sinProveedor: string[] };
      return {
        ok: !r.sinProveedor.length,
        texto: `${r.creadas === 1 ? "Quedó una orden" : `Quedaron ${r.creadas} órdenes`} en borrador.${r.sinProveedor.length ? ` Sin proveedor, y por eso sin orden: ${lista(r.sinProveedor)}. Asígnalo en Presupuesto.` : ""}`,
      };
    },
  );

  return (
    <div className="flex flex-col gap-6">
      {emitidas.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-3">
          <Cifra titulo="Comprometido en órdenes" valor={cop(comprometido)} detalle={`${emitidas.length} ${emitidas.length === 1 ? "orden emitida" : "órdenes emitidas"}`} />
          <Cifra titulo="Facturado" valor={cop(facturado)} detalle="Facturas aprobadas de esas partidas" />
          <Cifra titulo="Por facturar" valor={cop(porFacturar)} detalle="Provisión de costo del proyecto" fuerte />
        </div>
      )}

      <Seccion
        sinRelleno
        titulo="Órdenes de compra"
        detalle={vigentes.length ? `Una por proveedor, armadas desde el presupuesto${borradores ? ` · ${borradores} en borrador` : ""}` : "Se arman solas al pasar el proyecto a producción, una por proveedor"}
        acciones={props.puedeGestionar && props.enProduccion && (
          <button className="btn btn-secundario" disabled={!!ocupado} onClick={generar}>
            <RefreshCw className="ico" /> {ocupado === "generar" ? "Armando…" : borradores || !vigentes.length ? "Armar borradores" : "Armar órdenes nuevas"}
          </button>
        )}
      >
        {aviso && <p className={`border-b border-borde px-5 py-2 text-sm ${aviso.ok ? "bg-verde/10 text-acento" : "bg-alerta/10 text-alerta"}`}>{aviso.texto}</p>}
        {props.sinOrden.length > 0 && props.enProduccion && (
          <p className="border-b border-borde bg-alerta/10 px-5 py-2 text-sm text-alerta">Partidas con costo y sin orden de compra: {lista(props.sinOrden)}. Asígnales el proveedor en Presupuesto y vuelve a armar los borradores.</p>
        )}
        {props.ordenes.length === 0 ? (
          <Vacio icono={ShoppingCart} titulo="Aún no hay órdenes" texto={props.enProduccion ? "Arma los borradores: el sistema agrupa las partidas por proveedor con su costo." : "Las órdenes se arman cuando el proyecto pasa a producción."} />
        ) : (
          <ul className="divide-y divide-borde">
            {props.ordenes.map((o) => (
              <li key={o.id} className={`p-5 ${o.estado === "anulada" ? "bg-fondo/40" : ""}`}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 font-semibold">
                      <span className="tabular-nums text-suave">{codigo(o.numero)}</span> {o.proveedor}
                      <span className={`etiqueta ${ESTADO[o.estado][1]}`}>{ESTADO[o.estado][0]}</span>
                      {o.numero_siigo && <span className="text-xs font-normal text-suave">Siigo {o.numero_siigo}</span>}
                    </p>
                    {o.estado === "borrador" && props.puedeGestionar ? (
                      <input aria-label={`NIT de ${o.proveedor}`} className="celda mt-1 w-40 text-xs" defaultValue={o.nit ?? ""} placeholder="NIT del proveedor"
                        onBlur={(e) => e.target.value !== (o.nit ?? "") && accion(o.id, () => enviar(`/api/ordenes/${o.id}`, "PATCH", { nit: e.target.value }))} />
                    ) : <p className="text-xs text-suave">{o.nit ? `NIT ${o.nit}` : "Sin NIT"}</p>}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <a className="btn btn-secundario no-underline" href={`/oc/${o.id}`} target="_blank"><Printer className="ico" /> Ver e imprimir</a>
                    {props.puedeGestionar && o.estado === "borrador" && (
                      <button className="btn" disabled={!!ocupado} onClick={() => {
                        const n = prompt(`¿Emitir ${codigo(o.numero)} a ${o.proveedor} por ${cop(o.cruce.valor)}?\n\nSi ya la creaste en Siigo, escribe su número (opcional).`);
                        if (n !== null) accion(o.id, () => enviar(`/api/ordenes/${o.id}`, "PATCH", { accion: "emitir", numero_siigo: n }), `${codigo(o.numero)} emitida.`);
                      }}><FileText className="ico" /> Emitir</button>
                    )}
                    {props.puedeGestionar && o.estado === "emitida" && (
                      <button className="btn btn-secundario" disabled={!!ocupado} onClick={() => {
                        if (confirm(`¿Anular ${codigo(o.numero)}? Sus partidas quedan libres para armar una orden nueva.`)) accion(o.id, () => enviar(`/api/ordenes/${o.id}`, "PATCH", { accion: "anular" }));
                      }}>Anular</button>
                    )}
                  </div>
                </div>

                <div className="mt-3 overflow-x-auto">
                  <table className="tabla tabla-compacta">
                    <thead><tr><th>Descripción</th><th className="num">Cant.</th><th className="num">Días</th><th className="num">Valor unit.</th><th className="num">Total</th></tr></thead>
                    <tbody>
                      {o.items.map((i) => (
                        <tr key={i.id}>
                          <td className="max-w-md">{i.descripcion}</td>
                          <td className="num">{i.cantidad}</td><td className="num">{i.dias}</td>
                          <td className="num">{cop(i.valor_unitario)}</td><td className="num font-semibold">{cop(i.valor_total)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {o.estado === "emitida" && (
                  <dl className="mt-3 flex flex-wrap gap-x-8 gap-y-1 text-sm">
                    <Par t="Valor de la orden" v={cop(o.cruce.valor)} />
                    <Par t="Facturado" v={cop(o.cruce.facturado)} />
                    {o.cruce.porRevisar > 0 && <Par t="Facturas por revisar" v={cop(o.cruce.porRevisar)} />}
                    {o.cruce.exceso > 0 ? <Par t="Facturado de más" v={cop(o.cruce.exceso)} tono="text-error" /> : <Par t="Por facturar" v={cop(o.cruce.saldo)} tono="text-primario" />}
                  </dl>
                )}
                {o.estado !== "emitida" && <p className="mt-3 text-right text-sm">Total <b className="tabular-nums">{cop(o.cruce.valor)}</b></p>}
              </li>
            ))}
          </ul>
        )}
      </Seccion>
    </div>
  );
}

function Cifra({ titulo, valor, detalle, fuerte }: { titulo: string; valor: string; detalle: string; fuerte?: boolean }) {
  return (
    <div className="tarjeta p-5">
      <p className="text-sm font-semibold text-suave">{titulo}</p>
      <p className={`cifra mt-2 text-2xl ${fuerte ? "text-primario" : ""}`}>{valor}</p>
      <p className="mt-1 text-xs text-suave">{detalle}</p>
    </div>
  );
}

function Par({ t, v, tono }: { t: string; v: string; tono?: string }) {
  return (
    <div className="flex items-baseline gap-2">
      <dt className="text-suave">{t}</dt>
      <dd className={`font-semibold tabular-nums ${tono ?? ""}`}>{v}</dd>
    </div>
  );
}
