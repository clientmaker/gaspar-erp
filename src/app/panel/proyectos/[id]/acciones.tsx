"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { enviarConfirmando } from "@/lib/cliente";

const MOTIVOS_PERDIDA = ["Precio", "Eligieron a otra agencia", "El cliente no tuvo presupuesto", "El cliente canceló el evento", "No respondió", "Otro"];

type Estado = "borrador" | "propuesta" | "aprobado" | "ejecutado" | "cerrado" | "perdido";

// Botones de cambio de estado según el estado actual y el rol.
const BOTONES: Record<Estado, { a: Estado; texto: string; controller?: boolean; peligro?: boolean; confirmar?: string }[]> = {
  borrador: [{ a: "perdido", texto: "Descartar propuesta", peligro: true, confirmar: "¿Descartar esta propuesta? Pasa a Perdidos y puedes reactivarla después." }],
  propuesta: [
    { a: "aprobado", texto: "Pasar a producción", controller: true, confirmar: "¿Pasar a producción? El costo de cada partida queda como su tope. Los gastos que lo pasen más allá de la tolerancia necesitarán tu aprobación." },
    { a: "perdido", texto: "Marcar como perdida", peligro: true, confirmar: "¿Marcar la propuesta como perdida? Sale de los proyectos activos y puedes reactivarla después." },
  ],
  aprobado: [{ a: "ejecutado", texto: "Marcar evento realizado" }],
  ejecutado: [
    { a: "cerrado", texto: "Preparar el cierre", controller: true },
    { a: "aprobado", texto: "Volver a producción" },
  ],
  cerrado: [{ a: "ejecutado", texto: "Reabrir proyecto", controller: true }],
  perdido: [{ a: "propuesta", texto: "Reactivar propuesta" }],
};

export default function Acciones(props: {
  id: string; estado: Estado; codigo: string | null; centroCosto: string | null; puedeAprobar: boolean; puedeCambiar: boolean; modo: "botones" | "codigo";
  socio?: { aprobada: boolean; quien: string; puedo: boolean };
}) {
  const router = useRouter();
  const [codigo, setCodigo] = useState(props.codigo ?? "");
  const [centro, setCentro] = useState(props.centroCosto ?? "");
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [perdiendo, setPerdiendo] = useState(false);
  const [motivo, setMotivo] = useState("");

  async function guardar(cuerpo: Record<string, unknown>, confirmar?: string) {
    if (confirmar && !confirm(confirmar)) return;
    setError(null);
    setOcupado(true);
    try {
      if (await enviarConfirmando(`/api/proyectos/${props.id}`, "PATCH", cuerpo)) router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setOcupado(false);
    }
  }

  const porAprobarSocio = props.estado === "propuesta" && props.socio && !props.socio.aprobada;
  const botones = BOTONES[props.estado].filter((b) => props.puedeCambiar && (!b.controller || props.puedeAprobar) && !(porAprobarSocio && b.a === "aprobado"));
  const cambioCodigo = codigo !== (props.codigo ?? "") || centro !== (props.centroCosto ?? "");

  return (
    <div className={`flex flex-col gap-2 ${props.modo === "botones" ? "items-end" : ""}`}>
      {props.modo === "botones" && <div className="flex flex-wrap justify-end gap-2">
        {porAprobarSocio && props.socio!.puedo && (
          <button className="btn" disabled={ocupado} onClick={() => guardar({ aprobar_socio: true }, "¿Apruebas la propuesta para enviarla al cliente?")}>Aprobar para enviar</button>
        )}
        {botones.map((b) => (
          <button
            key={b.a}
            className={b.peligro ? "btn btn-secundario" : "btn"}
            disabled={ocupado}
            onClick={() => {
              if (b.a === "cerrado") return router.push("?tab=cierre");
              if (b.a === "perdido") return setPerdiendo(true);
              if (b.a === "aprobado" && !(codigo && centro)) return setError("Para pasar a producción, asigna antes el código del proyecto y el centro de costo en Resumen, en Datos contables.");
              guardar({ estado: b.a, ...(cambioCodigo ? { codigo, centro_costo: centro } : {}) }, b.confirmar);
            }}
          >
            {b.texto}
          </button>
        ))}
      </div>}
      {props.modo === "botones" && perdiendo && <div className="flex flex-wrap items-end justify-end gap-2">
        <label className="flex flex-col text-sm">
          <span className="text-xs text-suave">¿Por qué se perdió?</span>
          <select className="campo" value={motivo} onChange={(e) => setMotivo(e.target.value)}>
            <option value="">Elige un motivo</option>
            {MOTIVOS_PERDIDA.map((m) => <option key={m}>{m}</option>)}
          </select>
        </label>
        <button className="btn" disabled={ocupado || !motivo} onClick={() => guardar({ estado: "perdido", motivo_perdida: motivo })}>Marcar como perdida</button>
        <button className="btn btn-secundario" onClick={() => setPerdiendo(false)}>Cancelar</button>
      </div>}
      {props.modo === "codigo" && (props.puedeAprobar && !["cerrado", "perdido"].includes(props.estado) ? (
        <div className="flex flex-wrap items-end gap-3 text-sm">
          <label className="flex flex-col">
            <span className="text-xs text-suave">Código del proyecto</span>
            <input aria-label="Código del proyecto" className="campo w-48" value={codigo} onChange={(e) => setCodigo(e.target.value)} placeholder="105-08-2026" />
          </label>
          <label className="flex flex-col">
            <span className="text-xs text-suave">Centro de costo</span>
            <input aria-label="Centro de costo" className="campo w-32" value={centro} onChange={(e) => setCentro(e.target.value)} placeholder="2026-54" />
          </label>
          {cambioCodigo && <button className="btn" disabled={ocupado} onClick={() => guardar({ codigo, centro_costo: centro })}>Guardar datos</button>}
        </div>
      ) : (
        <p className="text-sm">{props.codigo ?? "Sin código"} · centro de costo {props.centroCosto ?? "sin asignar"}</p>
      ))}
      {error && <p className="text-sm text-error">{error}</p>}
    </div>
  );
}
