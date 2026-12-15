"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { enviar } from "@/lib/cliente";

type Opcion = { id: string; nombre: string };

// Formulario para registrar horas propias.
export default function Registro({ proyectos, clientes, actividades, hoy }: {
  proyectos: (Opcion & { cliente: string | null })[]; clientes: Opcion[]; actividades: Record<string, string>; hoy: string;
}) {
  const router = useRouter();
  const [v, setV] = useState({ destino: "", fecha: hoy, horas: "", actividad: "produccion", nota: "" });
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    setOcupado(true);
    setAviso(null);
    const [tipo, id] = v.destino.split(":");
    try {
      await enviar("/api/horas", "POST", {
        proyecto_id: tipo === "p" ? id : undefined, cliente_id: tipo === "c" ? id : undefined,
        fecha: v.fecha, horas: v.horas, actividad: v.actividad, nota: v.nota,
      });
      setV({ ...v, horas: "", nota: "" });
      setAviso({ ok: true, texto: "Horas registradas." });
      router.refresh();
    } catch (err) {
      setAviso({ ok: false, texto: (err as Error).message });
    } finally {
      setOcupado(false);
    }
  }

  return (
    <form onSubmit={guardar} className="grid gap-4 md:grid-cols-[minmax(0,2fr)_10rem_7rem_minmax(0,1fr)]">
      <label className="etiqueta-campo">Proyecto o cliente
        <select className="campo" value={v.destino} onChange={(e) => setV({ ...v, destino: e.target.value })}>
          <option value="">Trabajo interno, sin proyecto</option>
          <optgroup label="Proyectos activos">
            {proyectos.map((p) => <option key={p.id} value={`p:${p.id}`}>{p.nombre}{p.cliente ? ` · ${p.cliente}` : ""}</option>)}
          </optgroup>
          {clientes.length > 0 && (
            <optgroup label="Cliente, sin proyecto todavía">
              {clientes.map((c) => <option key={c.id} value={`c:${c.id}`}>{c.nombre}</option>)}
            </optgroup>
          )}
        </select>
      </label>
      <label className="etiqueta-campo">Fecha
        <input type="date" className="campo" max={hoy} value={v.fecha} onChange={(e) => setV({ ...v, fecha: e.target.value })} />
      </label>
      <label className="etiqueta-campo">Horas
        <input className="campo num" inputMode="decimal" placeholder="2,5" value={v.horas} onChange={(e) => setV({ ...v, horas: e.target.value })} />
      </label>
      <label className="etiqueta-campo">Actividad
        <select className="campo" value={v.actividad} onChange={(e) => setV({ ...v, actividad: e.target.value })}>
          {Object.entries(actividades).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
        </select>
      </label>
      <label className="etiqueta-campo md:col-span-3">Nota (opcional)
        <input className="campo" value={v.nota} onChange={(e) => setV({ ...v, nota: e.target.value })} placeholder="Visita técnica al venue" />
      </label>
      <div className="flex items-end">
        <button className="btn w-full justify-center" disabled={ocupado}>{ocupado ? <Loader2 className="ico animate-spin" /> : <Plus className="ico" />} Registrar</button>
      </div>
      {aviso && <p role="status" className={`text-sm md:col-span-4 ${aviso.ok ? "text-acento" : "text-error"}`}>{aviso.texto}</p>}
    </form>
  );
}

export function Borrar({ id }: { id: string }) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false);
  return (
    <button type="button" aria-label="Borrar registro" disabled={ocupado} className="rounded-lg p-1.5 text-suave hover:bg-superficie-2 hover:text-error"
      onClick={async () => {
        if (!window.confirm("¿Borrar este registro de horas?")) return;
        setOcupado(true);
        await enviar(`/api/horas?id=${id}`, "DELETE").catch(() => null);
        router.refresh();
      }}>
      <Trash2 className="size-4" />
    </button>
  );
}
