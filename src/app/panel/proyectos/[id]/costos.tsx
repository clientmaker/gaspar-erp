"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { enviarConfirmando } from "@/lib/cliente";
import { cop, hoyBogota } from "@/lib/formato";
import RevisionCosto, { type CostoVista } from "@/components/revision-costo";
import { Seccion, Vacio } from "@/components/ui";
import { Plus, ReceiptText, X } from "lucide-react";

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
      const r = await enviarConfirmando<{ ok: boolean; pendiente?: boolean }>("/api/costos", "POST", f);
      if (!r) return;
      if (r.pendiente) alert("La factura pasa el tope de su partida más allá de la tolerancia. Quedó por revisar para que el socio líder del cliente apruebe el sobrecosto.");
      setAbierto(false);
      router.refresh();
    } catch (er) {
      setError((er as Error).message);
    } finally {
      setGuardando(false);
    }
  }

  const total = props.costos.filter((c) => c.estado !== "rechazado").reduce((t, c) => t + c.valor, 0);
  return (
    <Seccion
      sinRelleno
      titulo={<span className="flex items-center gap-2">Costos reales {pendientes.length > 0 && <span className="contador">{pendientes.length}</span>}</span>}
      detalle={props.costos.length ? `${props.costos.length} registros · ${cop(total)} sin rechazados${pendientes.length ? ` · ${cop(pendientes.reduce((s, c) => s + c.valor, 0))} por revisar` : ""}` : "Facturas de proveedores y legalizaciones del equipo de campo"}
      acciones={props.puedeFactura && enProduccion && (
        <button className={`btn ${abierto ? "btn-secundario" : ""}`} onClick={() => setAbierto(!abierto)}>{abierto ? <><X className="ico" /> Cancelar</> : <><Plus className="ico" /> Registrar factura</>}</button>
      )}
    >
      {abierto && (
        <form onSubmit={registrar} className="grid gap-3 border-b border-borde bg-fondo/60 p-5 md:grid-cols-4">
          <p className="text-sm font-semibold md:col-span-4">Factura de proveedor</p>
          <input aria-label="Proveedor" name="proveedor" className="campo" placeholder="Proveedor" required />
          <input aria-label="NIT" name="nit" className="campo" placeholder="NIT" required />
          <input aria-label="Número de factura" name="documento" className="campo" placeholder="N.º de factura" required />
          <input aria-label="Fecha" name="fecha" type="date" className="campo" defaultValue={hoyBogota()} required />
          <input aria-label="Concepto" name="concepto" className="campo md:col-span-2" placeholder="Concepto" required />
          <input aria-label="Valor antes de IVA" name="valor" type="number" min="1" className="campo" placeholder="Valor antes de IVA" required />
          <select aria-label="Categoría" name="categoria_id" className="campo" required defaultValue="">
            <option value="" disabled>Categoría</option>
            {props.categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </select>
          <select aria-label="Partida del presupuesto" name="partida_id" className="campo md:col-span-2" defaultValue="">
            <option value="">Partida del presupuesto (opcional)</option>
            {props.partidas.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
          </select>
          <input aria-label="Soporte" name="soporte" type="file" accept="image/*,application/pdf" className="campo" />
          <button className="btn" disabled={guardando}>{guardando ? "Registrando…" : "Registrar factura"}</button>
          {error && <p className="text-sm text-error md:col-span-4">{error}</p>}
        </form>
      )}

      {props.costos.length === 0 ? (
        <Vacio icono={ReceiptText} titulo={enProduccion ? "Aún no hay costos" : "Aún no hay costos"}
          texto={enProduccion ? "Aquí aparecen las legalizaciones que sube el equipo desde el celular y las facturas de proveedores." : "Cuando el proyecto se apruebe, el equipo podrá legalizar gastos y registrar facturas."} />
      ) : (
        <div className="overflow-x-auto">
          <table className="tabla min-w-[900px]">
            <thead><tr><th>Fecha</th><th>Concepto</th><th>Proveedor</th><th>Clasificación</th><th className="num">Valor</th><th>Estado</th></tr></thead>
            <tbody>
              {props.costos.map((c) => <RevisionCosto key={c.id} c={c} partidas={props.partidas} categorias={props.categorias} puedeRevisar={props.puedeRevisar} />)}
            </tbody>
          </table>
        </div>
      )}
    </Seccion>
  );
}
