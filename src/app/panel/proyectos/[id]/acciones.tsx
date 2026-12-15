"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { enviar } from "@/lib/cliente";

type Estado = "borrador" | "propuesta" | "aprobado" | "ejecutado" | "cerrado" | "perdido";

// Botones de cambio de estado según el estado actual y el rol.
const BOTONES: Record<Estado, { a: Estado; texto: string; controller?: boolean; peligro?: boolean }[]> = {
  borrador: [{ a: "perdido", texto: "Descartar", peligro: true }],
  propuesta: [
    { a: "aprobado", texto: "Pasar a producción", controller: true },
    { a: "perdido", texto: "Marcar como perdida", peligro: true },
  ],
  aprobado: [{ a: "ejecutado", texto: "Marcar evento realizado" }],
  ejecutado: [
    { a: "cerrado", texto: "Cerrar proyecto", controller: true },
    { a: "aprobado", texto: "Volver a producción" },
  ],
  cerrado: [{ a: "ejecutado", texto: "Reabrir", controller: true }],
  perdido: [{ a: "propuesta", texto: "Reactivar propuesta" }],
};

export default function Acciones(props: {
  id: string; estado: Estado; codigo: string | null; centroCosto: string | null; puedeAprobar: boolean; puedeCambiar: boolean; modo: "botones" | "codigo";
}) {
  const router = useRouter();
  const [codigo, setCodigo] = useState(props.codigo ?? "");
  const [centro, setCentro] = useState(props.centroCosto ?? "");
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function guardar(cuerpo: Record<string, unknown>, confirmar?: string) {
    if (confirmar && !confirm(confirmar)) return;
    setError(null);
    setOcupado(true);
    try {
      await enviar(`/api/proyectos/${props.id}`, "PATCH", cuerpo);
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setOcupado(false);
    }
  }

  const botones = BOTONES[props.estado].filter((b) => props.puedeCambiar && (!b.controller || props.puedeAprobar));
  const cambioCodigo = codigo !== (props.codigo ?? "") || centro !== (props.centroCosto ?? "");

  return (
    <div className={`flex flex-col gap-2 ${props.modo === "botones" ? "items-end" : ""}`}>
      {props.modo === "botones" && <div className="flex flex-wrap justify-end gap-2">
        {botones.map((b) => (
          <button
            key={b.a}
            className={b.peligro ? "btn btn-secundario" : "btn"}
            disabled={ocupado}
            onClick={() => {
              if (b.a === "aprobado" && !(codigo && centro)) return setError("Antes de aprobar, asigna el código del proyecto y el centro de costo en Resumen → Datos para Siigo.");
              guardar({ estado: b.a, ...(cambioCodigo ? { codigo, centro_costo: centro } : {}) }, b.peligro ? `¿Seguro que quieres ${b.texto.toLowerCase()}?` : undefined);
            }}
          >
            {b.texto}
          </button>
        ))}
      </div>}
      {props.modo === "codigo" && (props.puedeAprobar && !["cerrado", "perdido"].includes(props.estado) ? (
        <div className="flex flex-wrap items-end gap-3 text-sm">
          <label className="flex flex-col">
            <span className="text-xs text-suave">Código del proyecto</span>
            <input aria-label="Código del proyecto" className="campo w-48" value={codigo} onChange={(e) => setCodigo(e.target.value)} placeholder="105-08-2026" />
          </label>
          <label className="flex flex-col">
            <span className="text-xs text-suave">Centro de costo Siigo</span>
            <input aria-label="Centro de costo Siigo" className="campo w-32" value={centro} onChange={(e) => setCentro(e.target.value)} placeholder="2026-54" />
          </label>
          {cambioCodigo && <button className="btn" disabled={ocupado} onClick={() => guardar({ codigo, centro_costo: centro })}>Guardar</button>}
        </div>
      ) : (
        <p className="text-sm">{props.codigo ?? "Sin código"} · centro de costo {props.centroCosto ?? "sin asignar"}</p>
      ))}
      {error && <p className="text-sm text-error">{error}</p>}
    </div>
  );
}
