"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { enviar } from "@/lib/cliente";

type U = { id: string; nombre: string; correo: string; rol: string; documento: string | null; activo: boolean; costo_hora: number | null };

export default function Usuarios({ usuarios, roles, yo }: { usuarios: U[]; roles: Record<string, string>; yo: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  async function llamar(metodo: string, cuerpo: unknown) {
    setError(null);
    setOcupado(true);
    try {
      await enviar("/api/usuarios", metodo, cuerpo);
      router.refresh();
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setOcupado(false);
    }
  }

  async function crear(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    if (await llamar("POST", Object.fromEntries(new FormData(form)))) form.reset();
  }

  return (
    <>
      <form onSubmit={crear} className="tarjeta grid gap-2 p-4 md:grid-cols-5">
        <input aria-label="Nombre" name="nombre" className="campo" placeholder="Nombre" required />
        <input aria-label="Correo" name="correo" type="email" className="campo" placeholder="Correo" required />
        <input aria-label="Cédula" name="documento" className="campo" placeholder="Cédula (para contabilidad)" />
        <select aria-label="Rol" name="rol" className="campo" required defaultValue="">
          <option value="" disabled>Rol</option>
          {Object.entries(roles).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <button className="btn" disabled={ocupado}>Agregar usuario</button>
      </form>
      {error && <p className="text-sm text-error">{error}</p>}
      <section className="tarjeta overflow-x-auto p-4">
        <table className="tabla">
          <thead><tr><th>Nombre</th><th>Correo</th><th>Cédula</th><th className="num">Costo por hora</th><th>Rol</th><th>Estado</th></tr></thead>
          <tbody>
            {usuarios.map((x) => (
              <tr key={x.id} className={x.activo ? "" : "opacity-60"}>
                <td>{x.nombre}</td>
                <td>{x.correo}</td>
                <td><input aria-label="Cédula" className="celda w-32" defaultValue={x.documento ?? ""} onBlur={(e) => e.target.value !== (x.documento ?? "") && llamar("PATCH", { id: x.id, documento: e.target.value })} /></td>
                <td className="num"><input aria-label={`Costo por hora de ${x.nombre}`} className="celda num w-28" inputMode="numeric" placeholder="Sin definir" defaultValue={x.costo_hora ? Number(x.costo_hora).toLocaleString("es-CO") : ""} onBlur={(e) => { const v = e.target.value.replace(/\D/g, ""); if (Number(v) !== Number(x.costo_hora ?? 0)) llamar("PATCH", { id: x.id, costo_hora: v || null }); }} /></td>
                <td>
                  <select aria-label="Rol" className="celda" value={x.rol} disabled={ocupado || x.id === yo} onChange={(e) => llamar("PATCH", { id: x.id, rol: e.target.value })}>
                    {Object.entries(roles).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </td>
                <td>
                  {x.id === yo ? <span className="etiqueta">Tú</span> : (
                    <button className="btn btn-secundario px-2 py-1 text-xs" disabled={ocupado} onClick={() => llamar("PATCH", { id: x.id, activo: !x.activo })}>{x.activo ? "Desactivar" : "Activar"}</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
