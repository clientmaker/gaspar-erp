"use client";

import { useState } from "react";
import { enviar } from "@/lib/cliente";

export default function NuevaPropuesta() {
  const [archivo, setArchivo] = useState<File | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function subir(e: React.FormEvent) {
    e.preventDefault();
    if (!archivo) return;
    setError(null);
    setCargando(true);
    const f = new FormData();
    f.append("archivo", archivo);
    try {
      const { id } = await enviar<{ id: string }>("/api/propuestas", "POST", f);
      window.location.href = `/panel/proyectos/${id}`;
    } catch (e) {
      setError(e instanceof Error ? e.message : "No pudimos leer la propuesta.");
      setCargando(false);
    }
  }

  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4">
      <h1 className="text-2xl font-bold">Nueva propuesta</h1>
      <p className="text-suave">
        Sube la propuesta que se le presentó al cliente. La IA la lee, arma la ficha del proyecto y te pregunta lo que no esté claro, como fechas, condiciones de pago o entregables.
      </p>
      <form onSubmit={subir} className="tarjeta flex flex-col gap-3 p-4">
        <input className="campo" type="file" accept="application/pdf,image/*" onChange={(e) => setArchivo(e.target.files?.[0] ?? null)} required />
        <p className="text-xs text-suave">PDF o imagen, hasta 20 MB. Si está en PowerPoint o Word, expórtala a PDF.</p>
        <button className="btn btn-primario" disabled={!archivo || cargando}>{cargando ? "Leyendo la propuesta… (puede tardar un minuto)" : "Subir y analizar"}</button>
        {error && <p className="text-sm text-error">{error}</p>}
      </form>
    </main>
  );
}
