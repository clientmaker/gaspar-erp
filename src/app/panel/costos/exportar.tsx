"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

// Pide el consecutivo inicial de cada tipo de comprobante y descarga el archivo para Siigo.
export default function Exportar({ tipos, listos }: { tipos: string[]; listos: number }) {
  const router = useRouter();
  const [consecutivos, setConsecutivos] = useState<Record<string, string>>({});
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const completos = tipos.every((t) => Number(consecutivos[t]) > 0);

  async function exportar() {
    if (!confirm(`¿Exportar ${listos} costos a contabilidad? Quedan marcados como exportados y ya no se pueden editar.`)) return;
    setError(null);
    setOcupado(true);
    try {
      const r = await fetch("/api/siigo/exportar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ consecutivos: Object.fromEntries(tipos.map((t) => [t, Number(consecutivos[t])])) }),
      });
      if (!r.ok) throw new Error(((await r.json().catch(() => ({}))) as { error?: string }).error || "No pudimos generar el archivo de comprobantes. Intenta de nuevo en un momento.");
      const url = URL.createObjectURL(await r.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = /filename="([^"]+)"/.exec(r.headers.get("Content-Disposition") ?? "")?.[1] ?? "comprobantes-contables.xlsx";
      a.click();
      URL.revokeObjectURL(url);
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setOcupado(false);
    }
  }

  if (!listos) return <p className="mt-3 text-sm text-suave">Ningún costo está listo. Completa las cuentas que faltan en Configuración contable para poder exportar.</p>;
  return (
    <div className="mt-4 flex flex-wrap items-end gap-3">
      {tipos.map((t) => (
        <label key={t} className="flex flex-col text-sm">
          <span className="text-xs text-suave">Siguiente consecutivo del comprobante {t}</span>
          <input aria-label={`Consecutivo del comprobante ${t}`} type="number" min="1" className="campo w-48" value={consecutivos[t] ?? ""} onChange={(e) => setConsecutivos({ ...consecutivos, [t]: e.target.value })} />
        </label>
      ))}
      <button className="btn" disabled={!completos || ocupado} onClick={exportar}>{ocupado ? "Generando archivo…" : `Exportar ${listos} costos`}</button>
      {error && <p className="w-full text-sm text-error">{error}</p>}
    </div>
  );
}
