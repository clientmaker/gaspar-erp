"use client";

import { useEffect, useRef, useState } from "react";
import { enviar } from "@/lib/cliente";
import { CAMPOS, faltantes, type Ficha } from "@/lib/ficha";
import { cop } from "@/lib/formato";

type Turno = { rol: "ia" | "comercial"; texto: string };

export default function Entrevista({ id, inicial, fichaInicial, propuestaUrl }: { id: string; inicial: Turno[]; fichaInicial: Ficha; propuestaUrl: string | null }) {
  const [turnos, setTurnos] = useState(inicial);
  const [ficha, setFicha] = useState(fichaInicial);
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fin = useRef<HTMLDivElement>(null);
  const pendientes = faltantes(ficha);

  useEffect(() => fin.current?.scrollIntoView({ behavior: "smooth" }), [turnos]);

  async function responder(e: React.FormEvent) {
    e.preventDefault();
    if (!texto.trim()) return;
    setError(null);
    setEnviando(true);
    setTurnos((t) => [...t, { rol: "comercial", texto }]);
    try {
      const r = await enviar<{ entrevista: Turno[]; ficha: Ficha }>(`/api/propuestas/${id}/entrevista`, "POST", { respuesta: texto });
      setTurnos(r.entrevista);
      setFicha(r.ficha);
      setTexto("");
    } catch (e) {
      setTurnos((t) => t.slice(0, -1));
      setError(e instanceof Error ? e.message : "No se pudo enviar.");
    }
    setEnviando(false);
  }

  async function crear() {
    setError(null);
    setEnviando(true);
    try {
      await enviar(`/api/propuestas/${id}/crear`, "POST");
      window.location.reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo crear el proyecto.");
      setEnviando(false);
    }
  }

  const valor = (v: unknown) => (v == null || v === "" ? null : typeof v === "number" ? (v > 1000 ? cop(v) : String(v)) : String(v));

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
      <section className="tarjeta flex min-h-[60vh] flex-col">
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {turnos.map((t, i) => (
            <div key={i} className={`max-w-[85%] whitespace-pre-wrap rounded-ui px-3 py-2 ${t.rol === "ia" ? "bg-superficie-2" : "ml-auto bg-primario text-primario-texto"}`}>{t.texto}</div>
          ))}
          {enviando && <div className="w-fit rounded-ui bg-superficie-2 px-3 py-2 text-suave">Pensando…</div>}
          <div ref={fin} />
        </div>
        <form onSubmit={responder} className="flex gap-2 border-t border-borde p-3">
          <input className="campo" placeholder="Tu respuesta" value={texto} onChange={(e) => setTexto(e.target.value)} disabled={enviando} autoFocus />
          <button className="btn btn-primario" disabled={enviando || !texto.trim()}>Enviar</button>
        </form>
      </section>

      <aside className="tarjeta flex flex-col gap-3 p-4">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Ficha del proyecto</h2>
          {propuestaUrl && <a href={propuestaUrl} target="_blank" className="text-sm">Ver propuesta</a>}
        </div>
        <dl className="space-y-1 text-sm">
          {CAMPOS.map((c) => {
            const v = valor(ficha[c.clave]);
            return (
              <div key={c.clave} className="flex justify-between gap-3">
                <dt className="text-suave">{c.etiqueta}{c.indispensable ? " *" : ""}</dt>
                <dd className={`text-right ${v ? "" : c.indispensable ? "text-error" : "text-suave"}`}>{v ?? "Falta"}</dd>
              </div>
            );
          })}
          <div className="flex justify-between gap-3">
            <dt className="text-suave">Partidas leídas</dt>
            <dd>{ficha.partidas.length}</dd>
          </div>
        </dl>
        <button className="btn btn-primario" onClick={crear} disabled={enviando || pendientes.length > 0}>
          {pendientes.length ? `Faltan ${pendientes.length} datos indispensables` : "Crear proyecto"}
        </button>
        {error && <p className="text-sm text-error">{error}</p>}
      </aside>
    </div>
  );
}
