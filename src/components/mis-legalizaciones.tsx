import { ReceiptText } from "lucide-react";
import { cop, fecha, ORIGENES } from "@/lib/formato";
import { Vacio } from "@/components/ui";

export type MiCosto = { id: string; fecha: string; concepto: string; valor: number; estado: string; origen: string; motivo_rechazo: string | null; proyecto: string | null };

const ESTADO: Record<string, [string, string]> = {
  pendiente: ["Por revisar", "etiqueta-azul"],
  aprobado: ["Aprobado", "etiqueta-verde"],
  rechazado: ["Rechazado", "etiqueta-gris"],
};

// Lista de gastos que legalizó la persona, con su estado de revisión.
export default function MisLegalizaciones({ costos }: { costos: MiCosto[] }) {
  return (
    <section className="tarjeta overflow-hidden">
      <div className="border-b border-borde px-5 py-4">
        <h2 className="font-bold">Mis legalizaciones</h2>
        <p className="text-xs text-suave">Últimas 30, con su estado de revisión</p>
      </div>
      {!costos.length ? <Vacio icono={ReceiptText} titulo="Aún no has legalizado gastos" texto="Aquí verás cada gasto que envíes y si contabilidad lo aprobó." /> : (
        <ul className="divide-y divide-borde">
          {costos.map((c) => (
            <li key={c.id} className="flex items-start justify-between gap-3 px-5 py-3.5">
              <div className="min-w-0">
                <p className="font-medium">{c.concepto}</p>
                <p className="mt-0.5 text-xs text-suave">{[fecha(c.fecha), ORIGENES[c.origen] ?? c.origen, c.proyecto].filter(Boolean).join(" · ")}</p>
                {c.motivo_rechazo && <p className="mt-1 text-xs text-error">Motivo del rechazo: {c.motivo_rechazo}</p>}
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <span className="cifra text-sm">{cop(c.valor)}</span>
                <span className={`etiqueta ${ESTADO[c.estado]?.[1] ?? ""}`}>{ESTADO[c.estado]?.[0] ?? c.estado}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
