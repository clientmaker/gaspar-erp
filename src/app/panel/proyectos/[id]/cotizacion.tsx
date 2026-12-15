"use client";

import { useRef, useState } from "react";
import { FileUp, X } from "lucide-react";
import { enviar } from "@/lib/cliente";
import { cop } from "@/lib/formato";

type Lectura = {
  id: string; proveedor: string | null; nit: string | null; documento: string | null; total: number | null;
  items: { descripcion: string; valor_total: number; partida_id: string | null }[];
};

// Adjuntar la cotización de un proveedor: la IA la lee, propone la partida de cada ítem y el usuario confirma.
export default function Cotizacion({ proyectoId, partidas, cerrar, aplicada }: {
  proyectoId: string; partidas: { id: string; nombre: string }[]; cerrar: () => void; aplicada: (alertas: string[]) => void;
}) {
  const entrada = useRef<HTMLInputElement>(null);
  const [leyendo, setLeyendo] = useState(false);
  const [aplicando, setAplicando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lectura, setLectura] = useState<Lectura | null>(null);
  const [asignar, setAsignar] = useState<(string | "")[]>([]);

  async function subir(archivo: File | undefined) {
    if (!archivo) return;
    setError(null);
    setLeyendo(true);
    const f = new FormData();
    f.set("archivo", archivo);
    try {
      const r = await enviar<Lectura>(`/api/proyectos/${proyectoId}/cotizaciones`, "POST", f);
      setLectura(r);
      setAsignar(r.items.map((i) => i.partida_id ?? ""));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLeyendo(false);
    }
  }

  async function aplicar() {
    if (!lectura) return;
    const asignaciones = lectura.items.map((i, k) => ({ partida_id: asignar[k], valor_total: i.valor_total })).filter((a) => a.partida_id);
    if (!asignaciones.length) return setError("Elige la partida de al menos un ítem.");
    setError(null);
    setAplicando(true);
    try {
      const r = await enviar<{ ok: boolean; alertas: string[] }>(`/api/proyectos/${proyectoId}/cotizaciones/${lectura.id}`, "POST", { asignaciones });
      aplicada(r.alertas);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setAplicando(false);
    }
  }

  return (
    <div className="border-b border-borde bg-fondo/60 p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold">Cotización de proveedor</p>
          <p className="text-xs text-suave">El costo de cada partida que elijas pasa a ser el valor cotizado.</p>
        </div>
        <button className="rounded-md p-1 text-suave hover:bg-oscuro/5" aria-label="Cerrar" onClick={cerrar}><X className="size-4" /></button>
      </div>

      {!lectura && (
        <label className={`mt-4 flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed border-primario/40 bg-white/60 px-5 py-8 text-center text-sm ${leyendo ? "pointer-events-none opacity-70" : "hover:bg-primario/5"}`}>
          <FileUp className="size-6 text-primario" />
          <span className="font-semibold">{leyendo ? "Leyendo la cotización…" : "Elige el PDF o la foto de la cotización"}</span>
          <span className="text-xs text-suave">{leyendo ? "Toma unos segundos" : "Hasta 15 MB"}</span>
          <input ref={entrada} type="file" accept="application/pdf,image/*" className="sr-only" onChange={(e) => subir(e.target.files?.[0])} />
        </label>
      )}

      {lectura && (
        <div className="mt-4 flex flex-col gap-3">
          <p className="text-sm">
            <span className="font-semibold">{lectura.proveedor ?? "Proveedor sin identificar"}</span>
            <span className="text-suave">{[lectura.nit && `NIT ${lectura.nit}`, lectura.documento, lectura.total && `total ${cop(lectura.total)} antes de IVA`].filter(Boolean).map((x) => ` · ${x}`).join("")}</span>
          </p>
          {lectura.items.length === 0 ? (
            <p className="text-sm text-suave">No encontramos ítems con valor en el documento. Revisa que sea una cotización legible.</p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-borde bg-white">
              <table className="tabla tabla-compacta">
                <thead><tr><th>Ítem cotizado</th><th className="num">Valor</th><th>Partida del presupuesto</th></tr></thead>
                <tbody>
                  {lectura.items.map((i, k) => (
                    <tr key={k}>
                      <td>{i.descripcion}</td>
                      <td className="num whitespace-nowrap font-semibold">{cop(i.valor_total)}</td>
                      <td>
                        <select aria-label={`Partida para ${i.descripcion}`} className="celda w-64" value={asignar[k] ?? ""} onChange={(e) => setAsignar((a) => a.map((x, j) => (j === k ? e.target.value : x)))}>
                          <option value="">No aplicar</option>
                          {partidas.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button className="btn btn-secundario" onClick={() => { setLectura(null); setAsignar([]); }}>Subir otra</button>
            <button className="btn" disabled={aplicando || !lectura.items.length} onClick={aplicar}>{aplicando ? "Aplicando…" : "Aplicar al presupuesto"}</button>
          </div>
        </div>
      )}
      {error && <p className="mt-3 text-sm text-error">{error}</p>}
    </div>
  );
}
