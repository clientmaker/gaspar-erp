"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2, Plus, Star, Trash2 } from "lucide-react";
import { enviar } from "@/lib/cliente";

export type Contacto = { id: string; nombre: string; cargo: string | null; correo: string | null; celular: string | null; principal: boolean };

// Contactos del cliente. El principal recibe la encuesta de satisfacción y el informe del proyecto.
export default function ContactosCliente({ clienteId, contactos, edita }: { clienteId: string; contactos: Contacto[]; edita: boolean }) {
  const router = useRouter();
  const [nuevo, setNuevo] = useState({ nombre: "", cargo: "", correo: "", celular: "", principal: false });
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState("");

  async function agregar(e: React.FormEvent) {
    e.preventDefault();
    setOcupado(true);
    setAviso("");
    try {
      await enviar(`/api/clientes/${clienteId}/contactos`, "POST", nuevo);
      setNuevo({ nombre: "", cargo: "", correo: "", celular: "", principal: false });
      router.refresh();
    } catch (err) {
      setAviso((err as Error).message);
    } finally {
      setOcupado(false);
    }
  }

  async function quitar(c: Contacto) {
    if (!window.confirm(`¿Quitar a ${c.nombre} de los contactos?`)) return;
    await enviar(`/api/clientes/${clienteId}/contactos?contacto=${c.id}`, "DELETE").catch((err) => setAviso((err as Error).message));
    router.refresh();
  }

  return (
    <div>
      {contactos.length === 0 ? <p className="px-5 py-6 text-sm text-suave">Aún no hay contactos. Agrega a quien recibe las propuestas y la encuesta de satisfacción.</p> : (
        <ul className="divide-y divide-borde">
          {contactos.map((c) => (
            <li key={c.id} className="flex items-center gap-3 px-5 py-3">
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 text-sm font-semibold">{c.nombre}{c.principal && <Star className="size-3.5 fill-current text-primario" aria-label="Principal" />}</p>
                <p className="truncate text-xs text-suave">{[c.cargo, c.correo, c.celular].filter(Boolean).join(" · ")}</p>
              </div>
              {edita && <button type="button" onClick={() => quitar(c)} className="rounded-lg p-1.5 text-suave hover:bg-superficie-2 hover:text-error" aria-label={`Quitar a ${c.nombre}`}><Trash2 className="size-4" /></button>}
            </li>
          ))}
        </ul>
      )}
      {edita && (
        <form onSubmit={agregar} className="grid gap-3 border-t border-borde px-5 py-4 sm:grid-cols-2">
          <input className="campo" placeholder="Nombre" aria-label="Nombre del contacto" value={nuevo.nombre} onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })} />
          <input className="campo" placeholder="Cargo" aria-label="Cargo" value={nuevo.cargo} onChange={(e) => setNuevo({ ...nuevo, cargo: e.target.value })} />
          <input className="campo" placeholder="Correo" aria-label="Correo" type="email" value={nuevo.correo} onChange={(e) => setNuevo({ ...nuevo, correo: e.target.value })} />
          <input className="campo" placeholder="Celular" aria-label="Celular" inputMode="tel" value={nuevo.celular} onChange={(e) => setNuevo({ ...nuevo, celular: e.target.value })} />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={nuevo.principal} onChange={(e) => setNuevo({ ...nuevo, principal: e.target.checked })} /> Contacto principal</label>
          <button className="btn justify-self-end" disabled={ocupado}>{ocupado ? <Loader2 className="ico animate-spin" /> : <Plus className="ico" />} Agregar contacto</button>
          {aviso && <p role="alert" className="text-sm text-error sm:col-span-2">{aviso}</p>}
        </form>
      )}
    </div>
  );
}
