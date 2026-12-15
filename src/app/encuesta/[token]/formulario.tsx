"use client";

import { useState } from "react";
import { Loader2, Send } from "lucide-react";

function Escala({ nombre, de, a, valor, poner, extremos }: { nombre: string; de: number; a: number; valor: number | null; poner: (n: number) => void; extremos: [string, string] }) {
  const nums = Array.from({ length: a - de + 1 }, (_, i) => de + i);
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-semibold">{nombre}</legend>
      <div className="flex flex-wrap gap-1.5">
        {nums.map((n) => (
          <button key={n} type="button" aria-pressed={valor === n} onClick={() => poner(n)}
            className={`grid size-9 place-items-center rounded-xl border text-sm font-semibold transition-colors ${valor === n ? "border-primario bg-primario text-white" : "border-borde bg-white hover:border-primario/60"}`}>
            {n}
          </button>
        ))}
      </div>
      <div className="flex justify-between text-xs text-suave"><span>{extremos[0]}</span><span>{extremos[1]}</span></div>
    </fieldset>
  );
}

export default function Formulario({ token }: { token: string }) {
  const [nota, setNota] = useState<number | null>(null);
  const [calidad, setCalidad] = useState<number | null>(null);
  const [servicio, setServicio] = useState<number | null>(null);
  const [comentario, setComentario] = useState("");
  const [estado, setEstado] = useState<"" | "enviando" | "listo">("");
  const [error, setError] = useState("");

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (nota === null) return setError("Elige un número del 0 al 10 en la primera pregunta.");
    setEstado("enviando");
    setError("");
    const r = await fetch(`/api/encuesta/${token}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ nota, calidad, servicio, comentario }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) {
      setError(d.error ?? "No pudimos enviar tus respuestas. Intenta de nuevo.");
      setEstado("");
      return;
    }
    setEstado("listo");
  }

  if (estado === "listo") return <p role="status" className="mt-6 rounded-xl bg-verde/15 p-4 text-sm font-medium text-acento">¡Gracias! Recibimos tus respuestas.</p>;

  return (
    <form onSubmit={enviar} className="mt-6 flex flex-col gap-6">
      <Escala nombre="¿Qué tan probable es que recomiendes a Gaspar a un colega?" de={0} a={10} valor={nota} poner={setNota} extremos={["Nada probable", "Muy probable"]} />
      <Escala nombre="¿Cómo calificas la producción y la calidad del evento?" de={1} a={5} valor={calidad} poner={setCalidad} extremos={["Muy mala", "Excelente"]} />
      <Escala nombre="¿Cómo calificas la atención del equipo?" de={1} a={5} valor={servicio} poner={setServicio} extremos={["Muy mala", "Excelente"]} />
      <label className="etiqueta-campo">¿Qué deberíamos mejorar o mantener? (opcional)
        <textarea className="campo min-h-24" value={comentario} onChange={(e) => setComentario(e.target.value)} />
      </label>
      {error && <p role="alert" className="text-sm text-error">{error}</p>}
      <button className="btn justify-center" disabled={estado === "enviando"}>{estado === "enviando" ? <Loader2 className="ico animate-spin" /> : <Send className="ico" />} Enviar respuestas</button>
    </form>
  );
}
