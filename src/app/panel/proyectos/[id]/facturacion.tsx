"use client";

import { useRouter } from "next/navigation";
import { Fragment, useState } from "react";
import { Ban, FileCheck2, HandCoins, Loader2, Plus } from "lucide-react";
import { enviar, enviarConfirmando } from "@/lib/cliente";
import { cop, fecha, pct } from "@/lib/formato";
import { diasVencida, pagadoFactura, saldoFactura, totalFactura, type Ingresos, type PyG } from "@/lib/ingresos";
import { Seccion } from "@/components/ui";

type Pago = { id: string; fecha: string; valor: number; retenciones: number; referencia: string | null };
export type FilaFactura = {
  id: string; tipo: "anticipo" | "factura" | "nota_credito"; estado: "solicitada" | "emitida" | "anulada";
  concepto: string; valor: number; iva_pct: number; numero: string | null; fecha: string | null; vence: string | null;
  solicitada_en: string; solicitante: string | null; pagos: Pago[];
};

const TIPOS = { anticipo: "Anticipo", factura: "Factura", nota_credito: "Nota crédito" } as const;
const aNumero = (s: string) => Number(s.replace(/[^\d]/g, "")) || 0;
const miles = (n: number) => (n ? n.toLocaleString("es-CO") : "");

export default function Facturacion({ id, facturas, ing, g, hoy, factura, solicita, condiciones, anticipoPct }: {
  id: string; facturas: FilaFactura[]; ing: Ingresos; g: PyG; hoy: string; factura: boolean; solicita: boolean;
  condiciones: string | null; anticipoPct: number | null;
}) {
  const router = useRouter();
  const [nueva, setNueva] = useState({ tipo: facturas.length ? "factura" : "anticipo", concepto: "", valor: 0, vence: "", numero: "", fecha: "" });
  const [abierta, setAbierta] = useState<{ id: string; modo: "emitir" | "pago" } | null>(null);
  const [form, setForm] = useState({ numero: "", fecha: hoy, vence: "", valor: 0, retenciones: 0, referencia: "" });
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);

  async function correr(fn: () => Promise<unknown>, ok: string) {
    setOcupado(true);
    setAviso(null);
    try {
      const r = await fn();
      if (r === null) return;
      setAviso({ ok: true, texto: ok });
      setAbierta(null);
      router.refresh();
    } catch (e) {
      setAviso({ ok: false, texto: (e as Error).message });
    } finally {
      setOcupado(false);
    }
  }

  const solicitar = (e: React.FormEvent) => {
    e.preventDefault();
    correr(async () => {
      const r = await enviarConfirmando(`/api/proyectos/${id}/facturas`, "POST", nueva);
      if (r) setNueva({ tipo: "factura", concepto: "", valor: 0, vence: "", numero: "", fecha: "" });
      return r;
    }, nueva.numero ? "Factura registrada." : "Solicitud enviada a contabilidad.");
  };

  const abrir = (f: FilaFactura, modo: "emitir" | "pago") => {
    setAbierta({ id: f.id, modo });
    setForm({ numero: "", fecha: hoy, vence: f.vence ?? "", valor: modo === "pago" ? saldoFactura(f) : 0, retenciones: 0, referencia: "" });
  };

  const sugerido = anticipoPct && !facturas.some((f) => f.tipo === "anticipo" && f.estado !== "anulada") ? Math.round(ing.venta * (anticipoPct / 100)) : null;

  return (
    <div className="flex flex-col gap-6">
      <div className="grid items-start gap-6 2xl:grid-cols-[minmax(0,1fr)_24rem]">
        <Seccion titulo="Facturas al cliente" detalle={`${cop(ing.facturado)} facturado de ${cop(ing.venta)} vendido · ${cop(ing.porFacturar)} por facturar`} sinRelleno>
          {facturas.length === 0 ? (
            <p className="px-5 py-6 text-sm text-suave">Aún no hay facturas ni anticipos. {condiciones ? `Condiciones de pago de la propuesta: ${condiciones}.` : ""}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="tabla min-w-[46rem]">
                <thead>
                  <tr><th>Documento</th><th>Fechas</th><th className="num">Valor</th><th className="num">Saldo</th><th></th></tr>
                </thead>
                <tbody>
                  {facturas.map((f) => {
                    const saldo = saldoFactura(f);
                    const vencida = f.estado === "emitida" && saldo > 0 ? diasVencida(f.vence, hoy) : 0;
                    const signo = f.tipo === "nota_credito" ? -1 : 1;
                    return (
                      <Fragment key={f.id}>
                        <tr className={f.estado === "anulada" ? "opacity-60" : ""}>
                          <td className="min-w-56">
                            <p className="font-semibold">{TIPOS[f.tipo]} {f.numero ?? ""}
                              {f.estado === "solicitada" && <span className="etiqueta ml-1.5">Por emitir</span>}
                              {f.estado === "anulada" && <span className="etiqueta etiqueta-gris ml-1.5">Anulada</span>}
                              {f.estado === "emitida" && saldo === 0 && f.tipo !== "nota_credito" && <span className="etiqueta etiqueta-verde ml-1.5">Pagada</span>}
                            </p>
                            <p className="text-xs text-suave">{f.concepto}{f.solicitante ? ` · pidió ${f.solicitante}` : ""}</p>
                          </td>
                          <td className="whitespace-nowrap text-sm">
                            {f.fecha ? fecha(f.fecha) : <span className="text-suave">Pedida {fecha(f.solicitada_en)}</span>}
                            {f.vence && <div className={`text-xs ${vencida ? "font-semibold text-error" : "text-suave"}`}>{vencida ? `Vencida hace ${vencida} días` : `Vence ${fecha(f.vence)}`}</div>}
                          </td>
                          <td className="num">{cop(signo * totalFactura(f))}<div className="text-xs text-suave">{cop(signo * f.valor)} sin IVA</div></td>
                          <td className="num font-semibold">{f.estado === "emitida" && f.tipo !== "nota_credito" ? cop(saldo) : "—"}</td>
                          <td className="whitespace-nowrap text-right">
                            {factura && f.estado === "solicitada" && <button className="btn" onClick={() => abrir(f, "emitir")}><FileCheck2 className="ico" /> Emitir</button>}
                            {factura && f.estado === "emitida" && saldo > 0 && <button className="btn btn-secundario" onClick={() => abrir(f, "pago")}><HandCoins className="ico" /> Registrar pago</button>}
                            {factura && f.estado !== "anulada" && (
                              <button className="ml-1 rounded-lg p-2 text-suave hover:bg-superficie-2 hover:text-error" aria-label={`Anular ${TIPOS[f.tipo].toLowerCase()}`} title="Anular"
                                onClick={() => window.confirm(`¿Anular ${TIPOS[f.tipo].toLowerCase()} ${f.numero ?? "solicitada"}? Si ya se emitió, anúlala también en el sistema contable.`) && correr(() => enviar(`/api/facturas/${f.id}`, "PATCH", { accion: "anular" }), "Anulada.")}>
                                <Ban className="size-4" />
                              </button>
                            )}
                          </td>
                        </tr>
                        {f.pagos.length > 0 && (
                          <tr>
                            <td colSpan={5} className="bg-superficie-2/50 py-2 text-xs text-suave">
                              Pagos: {f.pagos.map((p) => `${fecha(p.fecha)} ${cop(p.valor)}${p.retenciones ? ` + ${cop(p.retenciones)} retenciones` : ""}${p.referencia ? ` (${p.referencia})` : ""}`).join(" · ")} · pagado {cop(pagadoFactura(f))}
                            </td>
                          </tr>
                        )}
                        {abierta?.id === f.id && (
                          <tr>
                            <td colSpan={5} className="bg-primario/5">
                              <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => {
                                e.preventDefault();
                                if (abierta.modo === "emitir") correr(() => enviar(`/api/facturas/${f.id}`, "PATCH", { accion: "emitir", numero: form.numero, fecha: form.fecha, vence: form.vence }), "Factura emitida.");
                                else correr(() => enviarConfirmando(`/api/facturas/${f.id}/pagos`, "POST", { fecha: form.fecha, valor: form.valor, retenciones: form.retenciones, referencia: form.referencia }), "Pago registrado.");
                              }}>
                                {abierta.modo === "emitir" ? (
                                  <>
                                    <label className="etiqueta-campo">Número de factura<input className="campo w-40" autoFocus value={form.numero} onChange={(e) => setForm({ ...form, numero: e.target.value })} placeholder="FE-1234" /></label>
                                    <label className="etiqueta-campo">Fecha<input type="date" className="campo" value={form.fecha} onChange={(e) => setForm({ ...form, fecha: e.target.value })} /></label>
                                    <label className="etiqueta-campo">Vence<input type="date" className="campo" value={form.vence} onChange={(e) => setForm({ ...form, vence: e.target.value })} /></label>
                                  </>
                                ) : (
                                  <>
                                    <label className="etiqueta-campo">Fecha<input type="date" className="campo" value={form.fecha} onChange={(e) => setForm({ ...form, fecha: e.target.value })} /></label>
                                    <label className="etiqueta-campo">Valor recibido<input className="campo num w-40" inputMode="numeric" value={miles(form.valor)} onChange={(e) => setForm({ ...form, valor: aNumero(e.target.value) })} /></label>
                                    <label className="etiqueta-campo">Retenciones<input className="campo num w-36" inputMode="numeric" value={miles(form.retenciones)} onChange={(e) => setForm({ ...form, retenciones: aNumero(e.target.value) })} /></label>
                                    <label className="etiqueta-campo">Referencia<input className="campo w-40" value={form.referencia} onChange={(e) => setForm({ ...form, referencia: e.target.value })} placeholder="Transferencia" /></label>
                                  </>
                                )}
                                <button className="btn" disabled={ocupado}>{ocupado && <Loader2 className="ico animate-spin" />} Guardar</button>
                                <button type="button" className="btn btn-secundario" onClick={() => setAbierta(null)}>Cancelar</button>
                              </form>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          {aviso && <p role="status" className={`border-t border-borde px-5 py-3 text-sm ${aviso.ok ? "text-acento" : "text-error"}`}>{aviso.texto}</p>}
        </Seccion>

        <Seccion titulo="P&G del proyecto" detalle={g.base === "facturado" ? "Sobre lo facturado" : "Sobre la venta presupuestada; cambia a lo facturado cuando se facture todo"}>
          <dl className="flex flex-col gap-2 text-sm">
            <Linea t="Ingresos sin IVA" v={cop(g.ingresos)} />
            <Linea t="Costos facturados" v={`− ${cop(g.costoReal)}`} />
            <Linea t="Provisiones (órdenes sin factura)" v={`− ${cop(g.provisiones)}`} />
            {g.comision > 0 && <Linea t="Comisión por referencia de cliente" v={`− ${cop(g.comision)}`} />}
            <Linea t="Utilidad del proyecto" v={cop(g.utilidad)} fuerte />
            <Linea t="Margen" v={pct(g.margen)} />
            {g.costoEquipo > 0 && (
              <>
                <Linea t="Horas del equipo" v={`− ${cop(g.costoEquipo)}`} />
                <Linea t="Utilidad después de horas" v={cop(g.utilidadDespuesEquipo)} fuerte />
              </>
            )}
          </dl>
          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-borde pt-4 text-sm">
            <div><p className="text-xs text-suave">Recaudado</p><p className="cifra">{cop(ing.recaudado)}</p></div>
            <div><p className="text-xs text-suave">Cartera</p><p className="cifra">{cop(ing.cartera)}</p>{ing.vencida > 0 && <p className="text-xs font-semibold text-error">{cop(ing.vencida)} vencida</p>}</div>
          </div>
        </Seccion>
      </div>

      {solicita && (
        <Seccion titulo={factura ? "Registrar o solicitar factura" : "Solicitar factura a contabilidad"} detalle={factura ? "Con número queda emitida; sin número queda como solicitud pendiente." : "Contabilidad la emite y registra el número."}>
          <form onSubmit={solicitar} className="grid gap-4 md:grid-cols-[10rem_1fr_12rem_10rem]">
            <label className="etiqueta-campo">Tipo
              <select className="campo" value={nueva.tipo} onChange={(e) => setNueva({ ...nueva, tipo: e.target.value })}>
                {Object.entries(TIPOS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
              </select>
            </label>
            <label className="etiqueta-campo">Concepto
              <input className="campo" value={nueva.concepto} onChange={(e) => setNueva({ ...nueva, concepto: e.target.value })} placeholder={nueva.tipo === "anticipo" ? "Anticipo del 50 % según propuesta" : "Saldo del evento"} />
            </label>
            <label className="etiqueta-campo">Valor sin IVA
              <input className="campo num" inputMode="numeric" value={miles(nueva.valor)} onChange={(e) => setNueva({ ...nueva, valor: aNumero(e.target.value) })} />
              {sugerido && nueva.tipo === "anticipo" && !nueva.valor && (
                <button type="button" className="self-start text-xs font-semibold text-primario" onClick={() => setNueva({ ...nueva, valor: sugerido })}>Usar {anticipoPct} %: {cop(sugerido)}</button>
              )}
              {!sugerido && nueva.tipo !== "nota_credito" && !nueva.valor && ing.porFacturar > 0 && (
                <button type="button" className="self-start text-xs font-semibold text-primario" onClick={() => setNueva({ ...nueva, valor: Math.max(0, ing.porFacturar - ing.solicitado) })}>Usar el saldo: {cop(Math.max(0, ing.porFacturar - ing.solicitado))}</button>
              )}
            </label>
            <label className="etiqueta-campo">Vence
              <input type="date" className="campo" value={nueva.vence} onChange={(e) => setNueva({ ...nueva, vence: e.target.value })} />
            </label>
            {factura && (
              <>
                <label className="etiqueta-campo">Número (si ya existe)<input className="campo" value={nueva.numero} onChange={(e) => setNueva({ ...nueva, numero: e.target.value })} placeholder="FE-1234" /></label>
                <label className="etiqueta-campo">Fecha de emisión<input type="date" className="campo" value={nueva.fecha} onChange={(e) => setNueva({ ...nueva, fecha: e.target.value })} /></label>
              </>
            )}
            <div className="flex items-end md:col-start-4">
              <button className="btn w-full justify-center" disabled={ocupado}>{ocupado ? <Loader2 className="ico animate-spin" /> : <Plus className="ico" />} {nueva.numero ? "Registrar" : "Solicitar"}</button>
            </div>
          </form>
        </Seccion>
      )}
    </div>
  );
}

function Linea({ t, v, fuerte }: { t: string; v: string; fuerte?: boolean }) {
  return (
    <div className={`flex justify-between gap-4 ${fuerte ? "border-t border-borde pt-2 font-bold" : ""}`}>
      <dt className={fuerte ? "" : "text-suave"}>{t}</dt>
      <dd className="tabular-nums">{v}</dd>
    </div>
  );
}
