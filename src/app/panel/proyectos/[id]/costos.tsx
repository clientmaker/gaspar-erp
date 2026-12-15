"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { enviar } from "@/lib/cliente";
import { cop, hoyBogota } from "@/lib/formato";
import RevisionCosto, { type CostoVista } from "@/components/revision-costo";

export default function Costos(props: {
  proyectoId: string; estado: string; costos: CostoVista[]; partidas: { id: string; nombre: string }[];
  categorias: { id: number; nombre: string }[]; puedeRevisar: boolean; puedeFactura: boolean;
}) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const enProduccion = ["aprobado", "ejecutado"].includes(props.estado);
  const pendientes = props.costos.filter((c) => c.estado === "pendiente");

  async function registrar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setGuardando(true);
    const f = new FormData(e.currentTarget);
    f.set("origen", "factura");
    f.set("proyecto_id", props.proyectoId);
    try {
      await enviar("/api/costos", "POST", f);
      setAbierto(false);
      router.refresh();
    } catch (er) {
      setError((er as Error).message);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <section className="tarjeta p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">
          Costos reales {pendientes.length > 0 && <span className="etiqueta ml-2">{pendientes.length} por revisar · {cop(pendientes.reduce((s, c) => s + c.valor, 0))}</span>}
        </h2>
        {props.puedeFactura && enProduccion && <button className="btn btn-secundario" onClick={() => setAbierto(!abierto)}>{abierto ? "Cancelar" : "Registrar factura de proveedor"}</button>}
      </div>

      {abierto && (
        <form onSubmit={registrar} className="mt-3 grid gap-2 rounded-lg border border-borde p-3 md:grid-cols-4">
          <input name="proveedor" className="campo" placeholder="Proveedor" required />
          <input name="nit" className="campo" placeholder="NIT" required />
          <input name="documento" className="campo" placeholder="N.º de factura" required />
          <input name="fecha" type="date" className="campo" defaultValue={hoyBogota()} required />
          <input name="concepto" className="campo md:col-span-2" placeholder="Concepto" required />
          <input name="valor" type="number" min="1" className="campo" placeholder="Valor antes de IVA" required />
          <select name="categoria_id" className="campo" required defaultValue="">
            <option value="" disabled>Categoría</option>
            {props.categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </select>
          <select name="partida_id" className="campo md:col-span-2" defaultValue="">
            <option value="">Partida del presupuesto (opcional)</option>
            {props.partidas.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
          </select>
          <input name="soporte" type="file" accept="image/*,application/pdf" className="campo" />
          <button className="btn" disabled={guardando}>{guardando ? "Guardando…" : "Registrar"}</button>
          {error && <p className="text-sm text-red-700 md:col-span-4">{error}</p>}
        </form>
      )}

      {props.costos.length === 0 ? (
        <p className="mt-3 text-sm text-suave">{enProduccion ? "Aún no hay costos registrados." : "Los costos se registran cuando el proyecto pasa a producción."}</p>
      ) : (
        <div className="mt-3 overflow-x-auto">
          <table className="tabla min-w-[900px]">
            <thead><tr><th>Fecha</th><th>Concepto</th><th>Proveedor</th><th>Clasificación</th><th className="num">Valor</th><th>Estado</th></tr></thead>
            <tbody>
              {props.costos.map((c) => <RevisionCosto key={c.id} c={c} partidas={props.partidas} categorias={props.categorias} puedeRevisar={props.puedeRevisar} />)}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
