"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { enviarConfirmando } from "@/lib/cliente";
import { cop, fecha, ORIGENES } from "@/lib/formato";

export type CostoVista = {
  id: string; origen: string; estado: string; fecha: string; proveedor: string | null; nit: string | null; documento: string | null;
  concepto: string; valor: number; partida_id: string | null; categoria_id: number | null; soporte_path: string | null;
  motivo_rechazo: string | null; exportado: boolean; registrador: string | null; proyecto?: string;
  cargo?: string; tarjeta?: string | null;
  aviso?: { texto: string; grave: boolean } | null;
};

const ESTADO_COSTO: Record<string, [string, string]> = {
  pendiente: ["Por revisar", "etiqueta-azul"],
  aprobado: ["Aprobado", "etiqueta-verde"],
  rechazado: ["Rechazado", "etiqueta-gris"],
};

// Una fila de costo con las acciones del controller: completar datos, aprobar o rechazar.
export default function RevisionCosto({ c, partidas, categorias, puedeRevisar }: {
  c: CostoVista; partidas?: { id: string; nombre: string }[]; categorias: { id: number; nombre: string }[]; puedeRevisar: boolean;
}) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const editable = puedeRevisar && !c.exportado;

  async function cambiar(cuerpo: Record<string, unknown>) {
    setError(null);
    setOcupado(true);
    try {
      if (await enviarConfirmando(`/api/costos/${c.id}`, "PATCH", cuerpo)) router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setOcupado(false);
    }
  }

  return (
    <tr className={c.estado === "rechazado" ? "bg-fondo/40" : c.estado === "pendiente" && editable ? "bg-azul/[0.04]" : ""}>
      <td className="whitespace-nowrap text-suave">{fecha(c.fecha)}</td>
      <td>
        <p className="font-medium">{c.concepto}</p>
        <p className="text-xs text-suave">
          {[ORIGENES[c.origen] ?? c.origen, c.cargo === "agencia" ? "cargo agencia" : c.cargo === "cliente" ? "cargo cliente" : null, c.tarjeta, c.proyecto, c.registrador].filter(Boolean).join(" · ")}
          {c.soporte_path && <> · <a href={`/api/archivo?bucket=soportes&ruta=${encodeURIComponent(c.soporte_path)}`} target="_blank">ver soporte</a></>}
        </p>
        {c.aviso && c.estado === "pendiente" && <p className={`text-xs font-semibold ${c.aviso.grave ? "text-error" : "text-alerta"}`}>{c.aviso.texto}{c.aviso.grave ? "; necesitará tu aprobación del sobrecosto." : ", dentro de la tolerancia."}</p>}
        {c.motivo_rechazo && <p className="text-xs text-error">Rechazo: {c.motivo_rechazo}</p>}
        {error && <p className="text-xs text-error">{error}</p>}
      </td>
      <td>
        <p>{c.proveedor ?? "—"}</p>
        {editable ? (
          <input aria-label="NIT" className="celda w-32 text-xs" defaultValue={c.nit ?? ""} placeholder="NIT" onBlur={(e) => e.target.value !== (c.nit ?? "") && cambiar({ nit: e.target.value })} />
        ) : <p className="text-xs text-suave">{c.nit ?? "Sin NIT"}{c.documento ? ` · ${c.documento}` : ""}</p>}
      </td>
      <td>
        {editable ? (
          <div className="flex flex-col gap-1">
            <select aria-label="Categoría" className="celda w-40 text-xs" value={c.categoria_id ?? ""} disabled={ocupado} onChange={(e) => cambiar({ categoria_id: Number(e.target.value) || null })}>
              <option value="">Categoría…</option>
              {categorias.map((k) => <option key={k.id} value={k.id}>{k.nombre}</option>)}
            </select>
            {partidas && (
              <select aria-label="Partida del presupuesto" className="celda w-40 text-xs" value={c.partida_id ?? ""} disabled={ocupado} onChange={(e) => cambiar({ partida_id: e.target.value || null })}>
                <option value="">Partida…</option>
                {partidas.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
              </select>
            )}
          </div>
        ) : <span className="text-xs">{categorias.find((k) => k.id === c.categoria_id)?.nombre ?? "—"}</span>}
      </td>
      <td className="num whitespace-nowrap font-semibold">{cop(c.valor)}</td>
      <td className="whitespace-nowrap">
        {c.exportado ? <span className="etiqueta etiqueta-oscuro">Exportado</span> : editable && c.estado === "pendiente" ? (
          <div className="flex gap-1">
            <button className="btn px-2 py-1 text-xs" disabled={ocupado} onClick={() => cambiar({ estado: "aprobado" })}>Aprobar</button>
            <button className="btn btn-secundario px-2 py-1 text-xs" disabled={ocupado} onClick={() => { const m = prompt("¿Por qué rechazas este gasto? Quien lo legalizó verá este motivo."); if (m?.trim()) cambiar({ estado: "rechazado", motivo: m }); }}>Rechazar</button>
          </div>
        ) : <span className={`etiqueta ${ESTADO_COSTO[c.estado]?.[1] ?? ""}`}>{ESTADO_COSTO[c.estado]?.[0] ?? c.estado}</span>}
      </td>
    </tr>
  );
}
