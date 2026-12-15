"use client";

import { useEffect, useRef, useState } from "react";
import { enviar } from "@/lib/cliente";
import { CAMPOS, faltantes, type Ficha } from "@/lib/ficha";
import { cop } from "@/lib/formato";
import { ArrowUp, Check, FileText, Sparkles } from "lucide-react";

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
      setError(e instanceof Error ? e.message : "No pudimos enviar tu respuesta.");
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
      setError(e instanceof Error ? e.message : "No pudimos crear el proyecto.");
      setEnviando(false);
    }
  }

  const valor = (v: unknown) => (v == null || v === "" ? null : typeof v === "number" ? (v > 1000 ? cop(v) : String(v)) : String(v));

  const completos = CAMPOS.filter((c) => valor(ficha[c.clave])).length;

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[1fr_22rem]">
      <section className="tarjeta flex h-[70vh] min-h-[28rem] flex-col overflow-hidden">
        <div className="flex items-center gap-3 border-b border-borde px-5 py-4">
          <span className="grid size-9 place-items-center rounded-xl bg-primario text-white"><Sparkles className="size-4" /></span>
          <div>
            <p className="font-bold">Entrevista de la propuesta</p>
            <p className="text-xs text-suave">Responde lo que la IA no encontró en el documento.</p>
          </div>
        </div>
        <div className="flex-1 space-y-4 overflow-y-auto bg-fondo/50 p-5">
          {turnos.map((t, i) => (
            <div key={i} className={`flex gap-2 ${t.rol === "ia" ? "" : "justify-end"}`}>
              {t.rol === "ia" && <span className="mt-1 grid size-7 shrink-0 place-items-center rounded-full bg-primario/10 text-primario"><Sparkles className="size-3.5" /></span>}
              <div className={`max-w-[80%] whitespace-pre-wrap px-4 py-2.5 text-[0.92rem] leading-relaxed ${t.rol === "ia" ? "rounded-2xl rounded-tl-md border border-borde bg-white" : "rounded-2xl rounded-tr-md bg-primario text-white"}`}>{t.texto}</div>
            </div>
          ))}
          {enviando && (
            <div className="flex gap-2">
              <span className="mt-1 grid size-7 place-items-center rounded-full bg-primario/10 text-primario"><Sparkles className="size-3.5" /></span>
              <div className="flex gap-1 rounded-2xl rounded-tl-md border border-borde bg-white px-4 py-3.5">
                {[0, 150, 300].map((d) => <span key={d} className="size-1.5 animate-bounce rounded-full bg-suave" style={{ animationDelay: `${d}ms` }} />)}
              </div>
            </div>
          )}
          <div ref={fin} />
        </div>
        <form onSubmit={responder} className="flex items-center gap-2 border-t border-borde bg-white p-3">
          <input className="campo border-0 shadow-none focus:outline-none" placeholder="Escribe tu respuesta" value={texto} onChange={(e) => setTexto(e.target.value)} disabled={enviando} autoFocus />
          <button className="btn size-10 shrink-0 rounded-full p-0" aria-label="Enviar respuesta" disabled={enviando || !texto.trim()}><ArrowUp className="size-4" /></button>
        </form>
      </section>

      <aside className="tarjeta flex flex-col gap-4 p-5 lg:sticky lg:top-6">
        <div className="flex items-center justify-between">
          <h2 className="font-bold">Ficha del proyecto</h2>
          {propuestaUrl && <a href={propuestaUrl} target="_blank" className="inline-flex items-center gap-1 text-sm"><FileText className="size-3.5" /> Propuesta</a>}
        </div>
        <div>
          <div className="flex justify-between text-xs text-suave"><span>{completos} de {CAMPOS.length} datos</span><span>{ficha.partidas.length} partidas · {ficha.partidas.filter((x) => (x.costo_unitario ?? 0) > 0).length} con costo</span></div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-fondo"><div className="h-full rounded-full bg-primario transition-all" style={{ width: `${(completos / CAMPOS.length) * 100}%` }} /></div>
        </div>
        <dl className="divide-y divide-borde text-sm">
          {CAMPOS.map((c) => {
            const v = valor(ficha[c.clave]);
            return (
              <div key={c.clave} className="flex items-start justify-between gap-3 py-2">
                <dt className="flex items-center gap-1.5 text-suave">
                  <span className={`grid size-4 shrink-0 place-items-center rounded-full ${v ? "bg-verde/25 text-acento" : c.indispensable ? "bg-error/10" : "bg-fondo"}`}>{v && <Check className="size-2.5" />}</span>
                  {c.etiqueta}
                </dt>
                <dd className={`text-right ${v ? "font-medium" : c.indispensable ? "text-error" : "text-suave"}`}>{v ?? (c.indispensable ? "Indispensable" : "—")}</dd>
              </div>
            );
          })}
        </dl>
        <button className="btn w-full justify-center" onClick={crear} disabled={enviando || pendientes.length > 0}>
          {pendientes.length ? `Faltan ${pendientes.length} datos indispensables` : "Crear proyecto"}
        </button>
        {error && <p className="rounded-lg bg-error/10 px-3 py-2 text-sm text-error">{error}</p>}
      </aside>
    </div>
  );
}
