"use client";

import { useState } from "react";
import { enviar } from "@/lib/cliente";

type Cat = { id: number; nombre: string; cuenta_contable: string | null };
type Origen = { origen: string; nombre: string; tipo_comprobante: string; cuenta_contrapartida: string | null };

export default function Formulario(props: { categorias: Cat[]; origenes: Origen[] }) {
  const [cats, setCats] = useState(props.categorias);
  const [origenes, setOrigenes] = useState(props.origenes);
  const [estado, setEstado] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  async function guardar() {
    setOcupado(true);
    setEstado(null);
    try {
      await enviar("/api/config/siigo", "PATCH", {
        categorias: cats.map((c) => ({ id: c.id, cuenta_contable: c.cuenta_contable })),
        origenes: origenes.map(({ origen, tipo_comprobante, cuenta_contrapartida }) => ({ origen, tipo_comprobante, cuenta_contrapartida })),
      });
      setEstado("Guardado.");
    } catch (e) {
      setEstado((e as Error).message);
    } finally {
      setOcupado(false);
    }
  }

  return (
    <>
      <section className="tarjeta p-4">
        <h2 className="font-semibold">Comprobante y contrapartida por tipo de gasto</h2>
        <table className="tabla mt-3">
          <thead><tr><th>Tipo de gasto</th><th>Tipo de comprobante</th><th>Cuenta de contrapartida (crédito)</th></tr></thead>
          <tbody>
            {origenes.map((o, i) => (
              <tr key={o.origen}>
                <td>{o.nombre}</td>
                <td><input aria-label="Tipo de comprobante" className="celda w-24" value={o.tipo_comprobante} onChange={(e) => setOrigenes(origenes.map((x, j) => (j === i ? { ...x, tipo_comprobante: e.target.value } : x)))} /></td>
                <td><input aria-label="Cuenta de contrapartida" className="celda w-40" value={o.cuenta_contrapartida ?? ""} placeholder="Ej. 23359501" onChange={(e) => setOrigenes(origenes.map((x, j) => (j === i ? { ...x, cuenta_contrapartida: e.target.value } : x)))} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="tarjeta p-4">
        <h2 className="font-semibold">Cuenta de costo por categoría de proveedor (débito)</h2>
        <table className="tabla mt-3">
          <thead><tr><th>Categoría</th><th>Cuenta contable</th></tr></thead>
          <tbody>
            {cats.map((c, i) => (
              <tr key={c.id}>
                <td>{c.nombre}</td>
                <td><input aria-label="Cuenta contable" className="celda w-40" value={c.cuenta_contable ?? ""} placeholder="Ej. 72959501" onChange={(e) => setCats(cats.map((x, j) => (j === i ? { ...x, cuenta_contable: e.target.value } : x)))} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <div className="flex items-center gap-3">
        <button className="btn" disabled={ocupado} onClick={guardar}>{ocupado ? "Guardando…" : "Guardar cuentas"}</button>
        {estado && <span className="text-sm text-suave">{estado}</span>}
      </div>
    </>
  );
}
