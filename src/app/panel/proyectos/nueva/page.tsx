"use client";

import { useEffect, useRef, useState } from "react";
import { Check, FileUp, Loader2, Sparkles } from "lucide-react";
import { enviar } from "@/lib/cliente";
import { Encabezado } from "@/components/ui";

// El análisis tarda cerca de 80 segundos: mostramos etapas aproximadas para que se vea el avance.
const ETAPAS: [number, string][] = [
  [0, "Subiendo el archivo"],
  [6, "Leyendo la propuesta"],
  [30, "Armando la ficha del proyecto"],
  [55, "Extrayendo las partidas del presupuesto"],
  [75, "Revisando qué datos faltan"],
];

export default function NuevaPropuesta() {
  const [archivo, setArchivo] = useState<File | null>(null);
  const [cargando, setCargando] = useState(false);
  const [segundos, setSegundos] = useState(0);
  const [encima, setEncima] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const entrada = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!cargando) return;
    const t = setInterval(() => setSegundos((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [cargando]);

  function elegir(f: File | undefined) {
    if (!f) return;
    if (f.size > 20 * 1024 * 1024) return setError("El archivo pasa de 20 MB. Exporta la propuesta a PDF con menor calidad de imagen.");
    setError(null);
    setArchivo(f);
  }

  async function subir() {
    if (!archivo) return;
    setError(null);
    setSegundos(0);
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

  const actual = ETAPAS.reduce((i, [desde], k) => (segundos >= desde ? k : i), 0);
  const avance = Math.min(95, Math.round((segundos / 85) * 100));

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <Encabezado ruta={[{ texto: "Proyectos", href: "/panel/proyectos" }, { texto: "Nueva propuesta" }]} titulo="Nueva propuesta"
        detalle="Sube la propuesta que se le presentó al cliente. La IA arma la ficha y el presupuesto, y te pregunta lo que no esté claro." />

      {!cargando ? (
        <section className="tarjeta p-6">
          <button
            type="button"
            onClick={() => entrada.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setEncima(true); }}
            onDragLeave={() => setEncima(false)}
            onDrop={(e) => { e.preventDefault(); setEncima(false); elegir(e.dataTransfer.files?.[0]); }}
            className={`flex w-full flex-col items-center rounded-xl border-2 border-dashed px-6 py-12 text-center transition-colors ${encima ? "border-primario bg-primario/5" : "border-borde hover:border-primario/50 hover:bg-fondo"}`}
          >
            <span className="grid size-12 place-items-center rounded-2xl bg-primario/10 text-primario"><FileUp className="size-6" /></span>
            {archivo ? (
              <>
                <p className="mt-4 font-semibold">{archivo.name}</p>
                <p className="mt-1 text-sm text-suave">{(archivo.size / 1024 / 1024).toFixed(1)} MB · haz clic para cambiarlo</p>
              </>
            ) : (
              <>
                <p className="mt-4 font-semibold">Arrastra aquí la propuesta o haz clic para buscarla</p>
                <p className="mt-1 text-sm text-suave">PDF o imagen, hasta 20 MB. Si está en PowerPoint, Word o Excel, expórtala a PDF.</p>
              </>
            )}
          </button>
          <input ref={entrada} className="hidden" type="file" accept="application/pdf,image/*" onChange={(e) => elegir(e.target.files?.[0])} />
          {error && <p className="mt-4 rounded-lg bg-error/10 px-3 py-2 text-sm text-error">{error}</p>}
          <div className="mt-5 flex items-center justify-between gap-3">
            <p className="text-xs text-suave">El análisis tarda alrededor de un minuto.</p>
            <button className="btn" disabled={!archivo} onClick={subir}><Sparkles className="ico" /> Analizar propuesta</button>
          </div>
        </section>
      ) : (
        <section className="tarjeta p-6" aria-live="polite">
          <div className="flex items-center justify-between gap-3">
            <p className="font-semibold">Analizando {archivo?.name}</p>
            <p className="cifra text-sm text-suave">{segundos} s</p>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-fondo">
            <div className="h-full rounded-full bg-primario transition-all duration-1000 ease-linear" style={{ width: `${avance}%` }} />
          </div>
          <ol className="mt-6 flex flex-col gap-3">
            {ETAPAS.map(([, texto], k) => (
              <li key={texto} className={`flex items-center gap-3 text-sm ${k > actual ? "text-suave" : "font-medium"}`}>
                <span className={`grid size-6 place-items-center rounded-full ${k < actual ? "bg-verde/20 text-acento" : k === actual ? "bg-primario/10 text-primario" : "bg-fondo"}`}>
                  {k < actual ? <Check className="size-3.5" /> : k === actual ? <Loader2 className="size-3.5 animate-spin" /> : null}
                </span>
                {texto}
              </li>
            ))}
          </ol>
          <p className="mt-6 text-xs text-suave">No cierres esta página. Al terminar te llevamos a la entrevista para completar la ficha.</p>
        </section>
      )}
    </div>
  );
}
