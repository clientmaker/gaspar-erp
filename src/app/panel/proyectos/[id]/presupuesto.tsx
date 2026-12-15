"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { enviar } from "@/lib/cliente";
import { cop, pct } from "@/lib/formato";
import { realPorPartida, resumen, type CostoCalculo } from "@/lib/presupuesto";

type Partida = {
  id?: string; clave: string; seccion: string; concepto: string; descripcion: string | null;
  cantidad: number; dias: number; valor_unitario: number; costo_unitario: number;
  proveedor: string | null; categoria_id: number | null;
};
type Costo = CostoCalculo & { partida_id: string | null };

let siguiente = 0;
const clave = () => `n${++siguiente}`;

export default function Presupuesto(props: {
  id: string; editable: boolean; gestionPct: number; ivaPct: number;
  partidasIniciales: Omit<Partida, "clave">[]; costos: Costo[]; categorias: { id: number; nombre: string }[];
}) {
  const router = useRouter();
  const [partidas, setPartidas] = useState<Partida[]>(props.partidasIniciales.map((p) => ({ ...p, clave: p.id ?? clave() })));
  const [gestion, setGestion] = useState(props.gestionPct);
  const [sucio, setSucio] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const r = useMemo(() => resumen(partidas, props.costos, gestion, props.ivaPct), [partidas, props.costos, gestion, props.ivaPct]);
  const real = useMemo(() => realPorPartida(props.costos), [props.costos]);
  const secciones = [...new Set(partidas.map((p) => p.seccion || "GENERAL"))];

  function cambiar(k: string, campo: keyof Partida, valor: string) {
    const numerico = ["cantidad", "dias", "valor_unitario", "costo_unitario", "categoria_id"].includes(campo);
    setPartidas((ps) => ps.map((p) => (p.clave === k ? { ...p, [campo]: numerico ? (valor === "" ? (campo === "categoria_id" ? null : 0) : Number(valor)) : valor } : p)));
    setSucio(true);
  }
  function agregar(seccion: string) {
    setPartidas((ps) => [...ps, { clave: clave(), seccion, concepto: "", descripcion: null, cantidad: 1, dias: 1, valor_unitario: 0, costo_unitario: 0, proveedor: null, categoria_id: null }]);
    setSucio(true);
  }
  function quitar(k: string) {
    setPartidas((ps) => ps.filter((p) => p.clave !== k));
    setSucio(true);
  }
  async function guardar() {
    setError(null);
    setGuardando(true);
    try {
      await enviar(`/api/proyectos/${props.id}/partidas`, "PUT", { partidas: partidas.map(({ clave: _c, ...p }) => p), gestion_pct: gestion });
      setSucio(false);
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setGuardando(false);
    }
  }

  const ed = props.editable;
  return (
    <section className="tarjeta p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">Presupuesto</h2>
        {ed && (
          <div className="flex gap-2">
            <button className="btn btn-secundario" onClick={() => { const s = prompt("Nombre de la sección (ej. PRODUCCIÓN)"); if (s?.trim()) agregar(s.trim().toUpperCase()); }}>Nueva sección</button>
            <button className="btn" disabled={!sucio || guardando} onClick={guardar}>{guardando ? "Guardando…" : sucio ? "Guardar cambios" : "Guardado"}</button>
          </div>
        )}
      </div>
      {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
      {partidas.length === 0 && <p className="mt-3 text-sm text-suave">Aún no hay partidas. {ed ? "Agrega una sección para empezar." : ""}</p>}

      <div className="mt-3 overflow-x-auto">
        <table className="tabla min-w-[1100px]">
          <thead>
            <tr>
              <th>Concepto</th><th>Proveedor</th><th>Categoría</th>
              <th className="num">Cant.</th><th className="num">Días</th><th className="num">Costo unit.</th><th className="num">Precio unit.</th>
              <th className="num">Costo total</th><th className="num">Precio total</th><th className="num">Real</th>{ed && <th />}
            </tr>
          </thead>
          {secciones.map((s) => (
            <tbody key={s}>
              <tr><td colSpan={ed ? 11 : 10} className="bg-superficie-2 text-xs font-bold uppercase tracking-[0.12em] text-primario">{s}</td></tr>
              {partidas.filter((p) => (p.seccion || "GENERAL") === s).map((p) => {
                const costoT = p.cantidad * p.dias * p.costo_unitario;
                const precioT = p.cantidad * p.dias * p.valor_unitario;
                const realP = p.id ? real.get(p.id) ?? 0 : 0;
                return (
                  <tr key={p.clave}>
                    <td>{ed ? <input className="celda w-56" value={p.concepto} onChange={(e) => cambiar(p.clave, "concepto", e.target.value)} placeholder="Concepto" /> : p.concepto}</td>
                    <td>{ed ? <input className="celda w-36" value={p.proveedor ?? ""} onChange={(e) => cambiar(p.clave, "proveedor", e.target.value)} /> : p.proveedor}</td>
                    <td>
                      {ed ? (
                        <select className="celda w-36" value={p.categoria_id ?? ""} onChange={(e) => cambiar(p.clave, "categoria_id", e.target.value)}>
                          <option value="">—</option>
                          {props.categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                        </select>
                      ) : props.categorias.find((c) => c.id === p.categoria_id)?.nombre}
                    </td>
                    {(["cantidad", "dias", "costo_unitario", "valor_unitario"] as const).map((c) => (
                      <td key={c} className="num">{ed ? <input type="number" className="celda num w-24" value={p[c]} onChange={(e) => cambiar(p.clave, c, e.target.value)} /> : c.endsWith("unitario") ? cop(p[c]) : p[c]}</td>
                    ))}
                    <td className="num">{cop(costoT)}</td>
                    <td className="num">{cop(precioT)}</td>
                    <td className={`num ${realP > costoT && costoT > 0 ? "text-red-700" : ""}`}>{realP ? cop(realP) : "—"}</td>
                    {ed && <td><button className="text-suave hover:text-red-700" title="Quitar" onClick={() => quitar(p.clave)}>✕</button></td>}
                  </tr>
                );
              })}
              {ed && <tr><td colSpan={11}><button className="text-sm" onClick={() => agregar(s)}>+ Agregar partida en {s}</button></td></tr>}
            </tbody>
          ))}
        </table>
      </div>

      <div className="mt-4 grid gap-1 text-sm md:ml-auto md:w-96">
        <Linea t="Subtotal" v={cop(r.subtotal)} />
        <Linea t={<>Gestión {ed ? <input type="number" step="0.5" className="celda num w-16" value={+(gestion * 100).toFixed(2)} onChange={(e) => { setGestion(Number(e.target.value) / 100); setSucio(true); }} /> : pct(gestion)} %</>} v={cop(r.comision)} />
        <Linea t="Valor a facturar sin IVA" v={cop(r.subtotalSinIva)} fuerte />
        <Linea t={`IVA ${pct(props.ivaPct)}`} v={cop(r.iva)} />
        <Linea t="Total con IVA" v={cop(r.total)} />
        <Linea t="Costo presupuestado" v={cop(r.costoPresupuestado)} />
        <Linea t="Ingreso neto presupuestado" v={r.costoPresupuestado ? `${cop(r.utilidadPresupuestada)} · ${pct(r.margenPresupuestado)}` : "Faltan los costos"} fuerte />
        {r.costoReal > 0 && <Linea t="Ingreso neto real" v={`${cop(r.utilidadReal)} · ${pct(r.margenReal)}`} fuerte />}
      </div>
    </section>
  );
}

function Linea({ t, v, fuerte }: { t: React.ReactNode; v: string; fuerte?: boolean }) {
  return (
    <div className={`flex items-center justify-between ${fuerte ? "font-semibold" : ""}`}>
      <span>{t}</span><span className="num">{v}</span>
    </div>
  );
}
