"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { FileUp, Plus, Save, Trash2 } from "lucide-react";
import { enviar } from "@/lib/cliente";
import { cop, pct } from "@/lib/formato";
import { evaluarSobrecosto, realPorPartida, resumen, type CostoCalculo, type Tolerancia } from "@/lib/presupuesto";
import Cotizacion from "./cotizacion";

type Partida = {
  id?: string; clave: string; seccion: string; concepto: string; descripcion: string | null;
  cantidad: number; dias: number; valor_unitario: number; costo_unitario: number;
  proveedor: string | null; categoria_id: number | null;
  fuente_costo: "estimado" | "cotizado" | null; cotizacion_id: string | null; tope_costo: number | null;
};
type Costo = CostoCalculo & { partida_id: string | null };

let siguiente = 0;
const clave = () => `n${++siguiente}`;
const miles = (n: number) => (n ? n.toLocaleString("es-CO", { maximumFractionDigits: 0 }) : "");

// Campo de dinero: muestra separador de miles y acepta lo que se escriba con o sin puntos.
function Dinero({ valor, cambiar, editable }: { valor: number; cambiar: (n: number) => void; editable: boolean }) {
  if (!editable) return <span className="tabular-nums">{miles(valor) || "0"}</span>;
  return (
    <input
      aria-label="Valor"
      inputMode="numeric"
      className="celda num w-24"
      value={miles(valor)}
      placeholder="0"
      onChange={(e) => cambiar(Number(e.target.value.replace(/\D/g, "")) || 0)}
    />
  );
}

export default function Presupuesto(props: {
  id: string; editable: boolean; gestionPct: number; ivaPct: number;
  partidasIniciales: Omit<Partida, "clave">[]; costos: Costo[]; categorias: { id: number; nombre: string }[];
  cotizaciones: Record<string, { proveedor: string | null; url: string }>; tolerancia: Tolerancia;
  margenMinimo: number | null; puedeCotizar: boolean; fijado: boolean; proveedores?: string[];
}) {
  const router = useRouter();
  const [partidas, setPartidas] = useState<Partida[]>(props.partidasIniciales.map((p) => ({ ...p, clave: p.id ?? clave() })));
  const [gestion, setGestion] = useState(props.gestionPct);
  const [sucio, setSucio] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);
  const [cotizando, setCotizando] = useState(false);

  const r = useMemo(() => resumen(partidas, props.costos, gestion, props.ivaPct), [partidas, props.costos, gestion, props.ivaPct]);
  const real = useMemo(() => realPorPartida(props.costos), [props.costos]);
  const secciones = [...new Set(partidas.map((p) => p.seccion || "GENERAL"))];
  const ed = props.editable;

  function poner(k: string, cambios: Partial<Partida>) {
    setPartidas((ps) => ps.map((p) => (p.clave === k ? { ...p, ...cambios } : p)));
    setSucio(true);
    setAviso(null);
  }
  function agregar(seccion: string) {
    setPartidas((ps) => [...ps, { clave: clave(), seccion, concepto: "", descripcion: null, cantidad: 1, dias: 1, valor_unitario: 0, costo_unitario: 0, proveedor: null, categoria_id: null, fuente_costo: null, cotizacion_id: null, tope_costo: null }]);
    setSucio(true);
  }
  function quitar(k: string) {
    setPartidas((ps) => ps.filter((p) => p.clave !== k));
    setSucio(true);
  }
  async function guardar() {
    setGuardando(true);
    try {
      await enviar(`/api/proyectos/${props.id}/partidas`, "PUT", { partidas: partidas.map(({ clave: _c, ...p }) => p), gestion_pct: gestion });
      setSucio(false);
      setAviso({ ok: true, texto: "Presupuesto guardado." });
      router.refresh();
    } catch (e) {
      setAviso({ ok: false, texto: (e as Error).message });
    } finally {
      setGuardando(false);
    }
  }

  const total = (p: Partida, campo: "valor_unitario" | "costo_unitario") => p.cantidad * p.dias * p[campo];
  const columnas = ed ? 10 : 9;
  const sinCosto = partidas.filter((p) => total(p, "valor_unitario") > 0 && total(p, "costo_unitario") <= 0).length;
  const bajoMinimo = props.margenMinimo !== null && r.costoPresupuestado > 0 && r.margenPresupuestado < props.margenMinimo;

  return (
    <div className="grid items-start gap-6 2xl:grid-cols-[1fr_20rem]">
      <datalist id="lista-proveedores">{(props.proveedores ?? []).map((n) => <option key={n} value={n} />)}</datalist>
      <section className="tarjeta overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-borde px-5 py-4">
          <div>
            <h2 className="font-bold">Partidas</h2>
            <p className="text-xs text-suave">{partidas.length} partidas en {secciones.length} secciones · precio al cliente y costo para Gaspar</p>
          </div>
          {ed && (
            <div className="flex flex-wrap items-center gap-2">
              {props.puedeCotizar && <button className="btn btn-secundario" disabled={cotizando} title={sucio ? "Guarda los cambios antes de adjuntar una cotización" : undefined} onClick={() => (sucio ? setAviso({ ok: false, texto: "Guarda los cambios del presupuesto antes de adjuntar una cotización." }) : setCotizando(true))}><FileUp className="ico" /> Adjuntar cotización</button>}
              <button className="btn btn-secundario" onClick={() => { const s = prompt("Nombre de la sección (por ejemplo, PRODUCCIÓN)"); if (s?.trim()) agregar(s.trim().toUpperCase()); }}><Plus className="ico" /> Sección</button>
              <button className="btn" disabled={!sucio || guardando} onClick={guardar}><Save className="ico" /> {guardando ? "Guardando…" : sucio ? "Guardar cambios" : "Sin cambios"}</button>
            </div>
          )}
        </div>
        {cotizando && (
          <Cotizacion
            proyectoId={props.id}
            partidas={partidas.filter((p) => p.id).map((p) => ({ id: p.id!, nombre: `${p.seccion} · ${p.concepto}` }))}
            cerrar={() => setCotizando(false)}
            aplicada={(alertas) => {
              setCotizando(false);
              setAviso(alertas.length ? { ok: false, texto: `Cotización aplicada. Queda por encima del tope: ${alertas.join("; ")}.` } : { ok: true, texto: "Cotización aplicada al presupuesto." });
              router.refresh();
            }}
          />
        )}
        {aviso && <p className={`border-b border-borde px-5 py-2 text-sm ${aviso.ok ? "bg-verde/10 text-acento" : "bg-error/10 text-error"}`}>{aviso.texto}</p>}
        {partidas.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-suave">Aún no hay partidas.{ed ? " Agrega una sección para empezar." : ""}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="tabla tabla-compacta min-w-[60rem]">
              <thead>
                <tr>
                  <th>Concepto</th><th>Proveedor</th><th>Categoría</th>
                  <th className="num">Cant.</th><th className="num">Días</th>
                  <th className="num">Costo unit.</th><th className="num">Precio unit.</th>
                  <th className="num">Costo total</th><th className="num">Precio total</th>{ed && <th />}
                </tr>
              </thead>
              {secciones.map((s) => {
                const filas = partidas.filter((p) => (p.seccion || "GENERAL") === s);
                const precioS = filas.reduce((a, p) => a + total(p, "valor_unitario"), 0);
                const costoS = filas.reduce((a, p) => a + total(p, "costo_unitario"), 0);
                return (
                  <tbody key={s}>
                    <tr>
                      <td colSpan={7} className="!bg-[#f6f1fc] text-[0.72rem] font-bold uppercase tracking-[0.12em] text-primario">{s}</td>
                      <td className="num !bg-[#f6f1fc] text-xs font-semibold text-suave">{cop(costoS)}</td>
                      <td className="num !bg-[#f6f1fc] text-xs font-bold text-primario">{cop(precioS)}</td>
                      {ed && <td className="!bg-[#f6f1fc]" />}
                    </tr>
                    {filas.map((p) => {
                      const costoT = total(p, "costo_unitario");
                      const realP = p.id ? real.get(p.id) ?? 0 : 0;
                      const tope = p.tope_costo ?? null;
                      const ev = tope !== null && realP > 0 ? evaluarSobrecosto(tope, realP, props.tolerancia) : null;
                      const colorReal = ev?.requiereAprobacion ? "font-semibold text-error" : ev?.tolerado ? "font-semibold text-alerta" : "text-acento";
                      const falta = total(p, "valor_unitario") > 0 && costoT <= 0;
                      const cot = p.cotizacion_id ? props.cotizaciones[p.cotizacion_id] : null;
                      return (
                        <tr key={p.clave} className="group">
                          <td>
                            {ed ? <input aria-label="Concepto" className="celda w-full min-w-44 font-medium" value={p.concepto} onChange={(e) => poner(p.clave, { concepto: e.target.value })} placeholder="Concepto" /> : <span className="font-medium">{p.concepto}</span>}
                            {p.descripcion && <p className="max-w-64 truncate px-1.5 text-xs text-suave" title={p.descripcion}>{p.descripcion}</p>}
                          </td>
                          <td>{ed ? <input aria-label="Proveedor" list="lista-proveedores" className="celda w-28" value={p.proveedor ?? ""} placeholder="—" onChange={(e) => poner(p.clave, { proveedor: e.target.value })} /> : p.proveedor ?? "—"}</td>
                          <td>
                            {ed ? (
                              <select aria-label="Categoría" className="celda w-32" value={p.categoria_id ?? ""} onChange={(e) => poner(p.clave, { categoria_id: Number(e.target.value) || null })}>
                                <option value="">—</option>
                                {props.categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                              </select>
                            ) : props.categorias.find((c) => c.id === p.categoria_id)?.nombre ?? "—"}
                          </td>
                          {(["cantidad", "dias"] as const).map((c) => (
                            <td key={c} className="num">{ed ? <input aria-label={c === "cantidad" ? "Cantidad" : "Días"} type="number" min="0" className="celda num w-14" value={p[c]} onChange={(e) => poner(p.clave, { [c]: Number(e.target.value) || 0 })} /> : p[c]}</td>
                          ))}
                          <td className="num">
                            <Dinero editable={ed} valor={p.costo_unitario} cambiar={(n) => poner(p.clave, { costo_unitario: n, fuente_costo: n > 0 ? "estimado" : null, cotizacion_id: null })} />
                            <p className="text-[0.7rem]">
                              {falta ? <span className="font-semibold text-alerta">Falta costo</span>
                                : p.fuente_costo === "cotizado" ? (cot ? <a href={cot.url} target="_blank" title={cot.proveedor ?? undefined}>cotizado</a> : <span className="text-[#0b6a87]">cotizado</span>)
                                : costoT > 0 ? <span className="text-suave">estimado</span> : null}
                            </p>
                          </td>
                          <td className="num"><Dinero editable={ed} valor={p.valor_unitario} cambiar={(n) => poner(p.clave, { valor_unitario: n })} /></td>
                          <td className="num text-suave">
                            {cop(costoT)}
                            {tope !== null && props.fijado && tope !== costoT && <p className="text-[0.7rem]">tope {cop(tope)}</p>}
                            {realP > 0 && <p className={`text-[0.7rem] ${colorReal}`} title={ev?.exceso ? `${pct(ev.pct)} por encima del tope` : undefined}>real {cop(realP)}</p>}
                          </td>
                          <td className="num font-semibold">{cop(total(p, "valor_unitario"))}</td>
                          {ed && <td><button className="rounded-md p-1 text-suave opacity-0 transition hover:bg-error/10 hover:text-error group-hover:opacity-100" title="Quitar partida" onClick={() => quitar(p.clave)}><Trash2 className="size-4" /></button></td>}
                        </tr>
                      );
                    })}
                    {ed && <tr><td colSpan={columnas}><button className="inline-flex items-center gap-1 text-sm font-medium text-primario" onClick={() => agregar(s)}><Plus className="size-4" /> Agregar partida</button></td></tr>}
                  </tbody>
                );
              })}
            </table>
          </div>
        )}
      </section>

      <aside className="tarjeta p-5 2xl:sticky 2xl:top-6">
        <h2 className="font-bold">Totales</h2>
        <dl className="mt-4 flex flex-col gap-2 text-sm">
          <Linea t="Subtotal" v={cop(r.subtotal)} />
          <Linea t={<span className="flex items-center gap-1">Gestión {ed ? <input aria-label="Porcentaje de gestión" type="number" step="0.5" className="celda num w-14" value={+(gestion * 100).toFixed(2)} onChange={(e) => { setGestion(Number(e.target.value) / 100); setSucio(true); }} /> : pct(gestion)}{ed && "%"}</span>} v={cop(r.comision)} />
          <div className="my-1 border-t border-borde" />
          <Linea t="Valor a facturar sin IVA" v={cop(r.subtotalSinIva)} fuerte />
          <Linea t={`IVA ${pct(props.ivaPct)}`} v={cop(r.iva)} />
          <Linea t="Total con IVA" v={cop(r.total)} />
          <div className="my-1 border-t border-borde" />
          <Linea t="Costo presupuestado" v={cop(r.costoPresupuestado)} />
          {props.fijado && <Linea t="Tope aprobado" v={cop(partidas.reduce((a, p) => a + (p.tope_costo ?? 0), 0))} />}
          <Linea t="Costo real aprobado" v={cop(r.costoReal)} />
        </dl>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-primario/8 p-3">
            <p className="text-xs font-semibold text-suave">Margen presupuestado</p>
            <p className={`cifra mt-1 text-xl ${bajoMinimo ? "text-alerta" : "text-primario"}`}>{r.costoPresupuestado ? pct(r.margenPresupuestado) : "—"}</p>
            <p className="text-[0.7rem] text-suave">{r.costoPresupuestado ? cop(r.utilidadPresupuestada) : "Faltan los costos"}</p>
            {props.margenMinimo !== null && <p className={`text-[0.7rem] ${bajoMinimo ? "font-semibold text-alerta" : "text-suave"}`}>mínimo {pct(props.margenMinimo)}</p>}
          </div>
          <div className="rounded-xl bg-oscuro/5 p-3">
            <p className="text-xs font-semibold text-suave">Margen real</p>
            <p className="cifra mt-1 text-xl">{r.costoReal ? pct(r.margenReal) : "—"}</p>
            <p className="text-[0.7rem] text-suave">{r.costoReal ? cop(r.utilidadReal) : "Sin costos aprobados"}</p>
          </div>
        </div>
        {sinCosto > 0 && !props.fijado && (
          <p className="mt-4 rounded-xl bg-alerta/10 p-3 text-xs leading-relaxed text-alerta">
            {sinCosto === 1 ? "Una partida no tiene costo" : `${sinCosto} partidas no tienen costo`}. Pon al menos un estimado o adjunta la cotización: al pasar a producción, ese costo queda como tope de gasto.
          </p>
        )}
      </aside>
    </div>
  );
}

function Linea({ t, v, fuerte }: { t: React.ReactNode; v: string; fuerte?: boolean }) {
  return (
    <div className={`flex items-center justify-between gap-3 ${fuerte ? "font-bold" : ""}`}>
      <dt className={fuerte ? "" : "text-suave"}>{t}</dt><dd className="tabular-nums">{v}</dd>
    </div>
  );
}
