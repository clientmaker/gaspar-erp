"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Loader2, Save } from "lucide-react";
import { enviar } from "@/lib/cliente";
import { cop, pct } from "@/lib/formato";
import { Seccion } from "@/components/ui";

type Partida = { id: string; concepto: string; seccion: string | null; excluida: boolean };

export default function Comision(props: { id: string; edita: boolean; activa: boolean; pct: number; base: number; valor: number; partidas: Partida[] }) {
  const router = useRouter();
  const [activa, setActiva] = useState(props.activa);
  const [porc, setPorc] = useState(String(+(props.pct * 100).toFixed(2)).replace(".", ","));
  const [excluidas, setExcluidas] = useState(new Set(props.partidas.filter((p) => p.excluida).map((p) => p.id)));
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);
  const secciones = useMemo(() => {
    const m = new Map<string, Partida[]>();
    for (const p of props.partidas) m.set(p.seccion || "General", [...(m.get(p.seccion || "General") ?? []), p]);
    return [...m.entries()];
  }, [props.partidas]);

  const resumen = props.activa
    ? `${pct(props.pct)} sobre ${cop(props.base)}: ${cop(props.valor)}, que entra como costo del proyecto.`
    : "Este proyecto no lleva comisión por referencia de cliente.";

  return (
    <Seccion titulo="Comisión por referencia de cliente" detalle={resumen}>
      {!props.edita ? null : (
        <form className="flex flex-col gap-4" onSubmit={async (e) => {
          e.preventDefault();
          setAviso(null); setOcupado(true);
          try {
            await enviar(`/api/proyectos/${props.id}/comision`, "PATCH", { activa, pct: porc, excluidas: [...excluidas] });
            setAviso({ ok: true, texto: "Comisión guardada." });
            router.refresh();
          } catch (x) { setAviso({ ok: false, texto: (x as Error).message }); }
          finally { setOcupado(false); }
        }}>
          <div className="flex flex-wrap items-end gap-4">
            <label className="flex items-center gap-2 text-sm font-semibold">
              <input type="checkbox" className="size-4 accent-[var(--color-primario)]" checked={activa} onChange={(e) => setActiva(e.target.checked)} />
              Este proyecto lleva comisión
            </label>
            {activa && (
              <label className="etiqueta-campo">
                Porcentaje del ingreso neto
                <span className="flex items-center gap-2">
                  <input className="campo num w-24" inputMode="decimal" value={porc} onChange={(e) => setPorc(e.target.value)} />
                  <span className="text-sm text-suave">%</span>
                </span>
              </label>
            )}
            <button className="btn ml-auto" disabled={ocupado}>{ocupado ? <Loader2 className="ico animate-spin" /> : <Save className="ico" />} Guardar</button>
          </div>
          {activa && (
            <details className="rounded-xl border border-borde px-4 py-3 text-sm" open={excluidas.size > 0}>
              <summary className="cursor-pointer font-semibold">Partidas que no entran en la base ({excluidas.size})</summary>
              <p className="mt-1 text-xs text-suave">Como en el Excel: la base es el ingreso neto del proyecto menos la venta y el costo de estas partidas (por ejemplo transporte, operación o financiación).</p>
              <div className="mt-3 grid gap-x-6 gap-y-3 md:grid-cols-2 xl:grid-cols-3">
                {secciones.map(([s, ps]) => (
                  <fieldset key={s} className="flex flex-col gap-1.5">
                    <legend className="mb-1 text-xs font-semibold uppercase tracking-wide text-suave">{s}</legend>
                    {ps.map((p) => (
                      <label key={p.id} className="flex items-start gap-2">
                        <input type="checkbox" className="mt-0.5 accent-[var(--color-primario)]" checked={excluidas.has(p.id)} onChange={(e) => {
                          const n = new Set(excluidas); if (e.target.checked) n.add(p.id); else n.delete(p.id); setExcluidas(n);
                        }} />
                        <span>{p.concepto}</span>
                      </label>
                    ))}
                  </fieldset>
                ))}
              </div>
            </details>
          )}
          {aviso && <p role="status" className={`text-sm ${aviso.ok ? "text-acento" : "text-error"}`}>{aviso.texto}</p>}
        </form>
      )}
    </Seccion>
  );
}
