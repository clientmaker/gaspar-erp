"use client";

import Link from "next/link";
import { useState } from "react";
import { CheckCircle2, Loader2, TriangleAlert, Upload } from "lucide-react";
import { enviar } from "@/lib/cliente";
import { cop } from "@/lib/formato";
import { Seccion, Vacio } from "@/components/ui";
import type { FilaConciliacion } from "@/lib/conciliacion";

type Resultado = { filas: FilaConciliacion[]; sinProyecto: { centro: string; valor: number }[]; movimientos: number; conIa: boolean; sinCentro: string[] };

const Dif = ({ v }: { v: number }) => (Math.abs(v) <= 1000 ? <span className="text-suave">—</span> : <span className={v > 0 ? "text-alerta" : "text-error"}>{v > 0 ? "+" : "−"}{cop(Math.abs(v))}</span>);

export default function Conciliar() {
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [r, setR] = useState<Resultado | null>(null);
  const descuadrados = r?.filas.filter((f) => !f.cuadra).length ?? 0;

  return (
    <div className="flex flex-col gap-6">
      <Seccion titulo="Cargar el reporte" detalle="Exporta del sistema contable el movimiento por centro de costo del periodo, en Excel o CSV. El archivo no se guarda.">
        <form className="flex flex-wrap items-end gap-3" onSubmit={async (e) => {
          e.preventDefault();
          const input = e.currentTarget.elements.namedItem("archivo") as HTMLInputElement;
          const archivo = input.files?.[0];
          if (!archivo) return setError("Elige el archivo del reporte.");
          const fd = new FormData();
          fd.set("archivo", archivo);
          setError(null); setOcupado(true);
          try { setR(await enviar<Resultado>("/api/conciliacion", "POST", fd)); }
          catch (x) { setError((x as Error).message); setR(null); }
          finally { setOcupado(false); }
        }}>
          <label className="etiqueta-campo min-w-0 flex-1">Reporte por centro de costo<input name="archivo" type="file" accept=".xlsx,.csv" className="campo min-w-0" /></label>
          <button className="btn" disabled={ocupado}>{ocupado ? <Loader2 className="ico animate-spin" /> : <Upload className="ico" />} Conciliar</button>
        </form>
        {error && <p role="alert" className="mt-3 text-sm text-error">{error}</p>}
      </Seccion>

      {r && (
        <>
          <p role="status" className="flex items-center gap-2 text-sm">
            {descuadrados ? <TriangleAlert className="ico text-alerta" /> : <CheckCircle2 className="ico text-acento" />}
            {r.filas.length === 0
              ? "Ningún centro de costo del reporte coincide con un proyecto."
              : descuadrados
                ? `${descuadrados} de ${r.filas.length} ${r.filas.length === 1 ? "proyecto no cuadra" : "proyectos no cuadran"}.`
                : `Los ${r.filas.length} proyectos del reporte cuadran.`}
            <span className="text-suave">Leímos {r.movimientos.toLocaleString("es-CO")} movimientos{r.conIa ? "; las columnas las identificó la IA, revisa que el resultado tenga sentido" : ""}.</span>
          </p>

          <Seccion titulo="Por proyecto" detalle="Ingresos: lo facturado sin IVA. Costos: los aprobados en el sistema. Diferencia: contable menos sistema." sinRelleno>
            {r.filas.length === 0 ? (
              <Vacio icono={TriangleAlert} titulo="Sin coincidencias" texto="Revisa que los proyectos tengan el centro de costo asignado igual que en el sistema contable." />
            ) : (
              <div className="overflow-x-auto">
                <table className="tabla tabla-compacta">
                  <thead>
                    <tr><th>Proyecto</th><th className="num">Ingresos contables</th><th className="num">Facturado</th><th className="num">Diferencia</th><th className="num">Costos contables</th><th className="num">Costos aprobados</th><th className="num">Diferencia</th><th><span className="sr-only">Estado</span></th></tr>
                  </thead>
                  <tbody>
                    {r.filas.map((f) => (
                      <tr key={f.id}>
                        <td className="min-w-56">
                          <Link href={`/panel/proyectos/${f.id}?tab=costos`} className="font-semibold text-texto">{f.nombre}</Link>
                          <p className="text-xs text-suave">Centro {f.centro}{f.gastos ? ` · gastos ${cop(f.gastos)}` : ""}</p>
                        </td>
                        <td className="num whitespace-nowrap">{cop(f.contableIngresos)}</td><td className="num whitespace-nowrap">{cop(f.sistemaIngresos)}</td><td className="num whitespace-nowrap"><Dif v={f.difIngresos} /></td>
                        <td className="num whitespace-nowrap">{cop(f.contableCostos)}</td><td className="num whitespace-nowrap">{cop(f.sistemaCostos)}</td><td className="num whitespace-nowrap"><Dif v={f.difCostos} /></td>
                        <td>{f.cuadra ? <span className="etiqueta etiqueta-verde">Cuadra</span> : <span className="etiqueta etiqueta-gris">Revisar</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Seccion>

          {(r.sinProyecto.length > 0 || r.sinCentro.length > 0) && (
            <div className="grid gap-6 xl:grid-cols-2">
              {r.sinProyecto.length > 0 && (
                <Seccion titulo="Centros sin proyecto" detalle="Están en el reporte contable, pero ningún proyecto tiene ese centro de costo.">
                  <ul className="flex flex-col divide-y divide-borde text-sm">
                    {r.sinProyecto.map((s) => <li key={s.centro} className="flex justify-between py-2"><span>{s.centro}</span><span className="cifra">{cop(s.valor)}</span></li>)}
                  </ul>
                </Seccion>
              )}
              {r.sinCentro.length > 0 && (
                <Seccion titulo="Proyectos sin centro de costo" detalle="Están en producción o ya ejecutados y no se pueden cruzar. Asígnales el centro en Resumen, en Datos contables.">
                  <ul className="flex flex-col divide-y divide-borde text-sm">{r.sinCentro.map((n) => <li key={n} className="py-2">{n}</li>)}</ul>
                </Seccion>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
