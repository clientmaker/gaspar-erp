"use client";

import { useEffect, useRef, useState } from "react";
import { PlayCircle, Volume2, VolumeX } from "lucide-react";

// Guion narrado por Gasparín. "inicio" es el segundo del audio en que arranca cada escena.
const ESCENAS = [
  { inicio: 0, texto: "¡Pará, pará, pará! Antes de entrar… dejame presentarte la casa." },
  { inicio: 4.82, texto: "Bienvenido a Gaspar OS." },
  { inicio: 6.42, texto: "Acá vive todo Gaspar: las propuestas, los presupuestos, las órdenes de compra, los costos, las facturas y el cierre de cada proyecto." },
  { inicio: 15.76, texto: "Y lo mejor: la rentabilidad real de cada evento, al día, sin perseguir a nadie por un Excel." },
  { inicio: 21.7, texto: "Yo soy Gasparín: mitad mago, mitad contador y cien por ciento entrometido." },
  { inicio: 26.85, texto: "¿Arrancamos? Te muestro todo en un ratito." },
];
const MODULOS = ["Propuestas", "Presupuestos", "Órdenes de compra", "Costos", "Facturas", "Cierres"];
const CHISPAS = Array.from({ length: 28 }, (_, i) => ({
  x: (i * 37) % 100, y: (i * 53) % 100, d: 2 + (i % 5), r: 1 + (i % 3),
}));

export default function Bienvenida({ nombre, alTerminar }: { nombre: string; alTerminar: (arrancar: boolean) => void }) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const sombrero = useRef<HTMLImageElement>(null);
  const [fase, setFase] = useState<"portada" | "corriendo" | "final">("portada");
  const [escena, setEscena] = useState(0);
  const [mudo, setMudo] = useState(false);
  const [t, setT] = useState(0);

  // El sombrero "habla": rebota con el volumen de la voz.
  useEffect(() => {
    if (fase !== "corriendo" || !audio.current) return;
    const el = audio.current;
    let ctx: AudioContext | null = null;
    let analizador: AnalyserNode | null = null;
    try {
      ctx = new AudioContext();
      const fuente = ctx.createMediaElementSource(el);
      analizador = ctx.createAnalyser();
      analizador.fftSize = 256;
      fuente.connect(analizador);
      analizador.connect(ctx.destination);
    } catch { /* sin Web Audio: el sombrero solo flota */ }
    const datos = new Uint8Array(128);
    let id = 0;
    const cuadro = () => {
      const s = el.currentTime;
      setT(s);
      let i = 0;
      while (i + 1 < ESCENAS.length && s >= ESCENAS[i + 1].inicio) i++;
      setEscena(i);
      if (analizador && sombrero.current) {
        analizador.getByteTimeDomainData(datos);
        let pico = 0;
        for (const v of datos) pico = Math.max(pico, Math.abs(v - 128));
        const n = Math.min(pico / 60, 1);
        sombrero.current.style.transform = `scale(${1 + n * 0.12}, ${1 - n * 0.06}) rotate(${(n * 6).toFixed(1)}deg)`;
      }
      id = requestAnimationFrame(cuadro);
    };
    id = requestAnimationFrame(cuadro);
    return () => { cancelAnimationFrame(id); ctx?.close(); };
  }, [fase]);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") salir(false); };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  });

  function arrancar() {
    const el = new Audio("/gasparin/bienvenida.mp3");
    el.muted = mudo;
    el.onended = () => setFase("final");
    audio.current = el;
    setFase("corriendo");
    el.play().catch(() => setFase("final"));
  }

  function salir(seguir: boolean) {
    audio.current?.pause();
    alTerminar(seguir);
  }

  function alternarMudo() {
    setMudo((m) => { if (audio.current) audio.current.muted = !m; return !m; });
  }

  const visto = (n: number) => fase === "final" || escena >= n;
  const desde = (n: number) => Math.max(0, t - ESCENAS[n].inicio);

  return (
    <div role="dialog" aria-modal="true" aria-label="Bienvenida a Gaspar OS" className="bienvenida fixed inset-0 z-[90] overflow-hidden text-white">
      <div aria-hidden className="absolute inset-0">
        {CHISPAS.map((c, i) => (
          <span key={i} className="bienvenida-chispa" style={{ left: `${c.x}%`, top: `${c.y}%`, width: c.r * 2, height: c.r * 2, animationDuration: `${c.d}s`, animationDelay: `${(i % 7) * 0.4}s` }} />
        ))}
      </div>

      <div className="relative mx-auto flex h-full max-w-3xl flex-col items-center justify-center gap-8 px-6 text-center">
        {fase === "portada" ? (
          <>
            <img src="/sombrero.png" alt="" className="bienvenida-flota size-28" />
            <div>
              <p className="text-sm tracking-[.3em] text-white/60 uppercase">Hola, {nombre}</p>
              <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">Bienvenido a Gaspar OS</h1>
            </div>
            <button autoFocus onClick={arrancar} className="bienvenida-boton">
              <PlayCircle className="size-5" /> Entrar
            </button>
            <p className="text-xs text-white/50">Sube el volumen: Gasparín tiene algo que decirte.</p>
          </>
        ) : (
          <>
            <div className="relative grid min-h-64 w-full place-items-center">
              {/* Escena 0 y 4: el sombrero */}
              {(escena === 0 || escena >= 4) && (
                <div key={escena === 0 ? "a" : "b"} className="bienvenida-cae flex flex-col items-center gap-4">
                  <img ref={sombrero} src="/sombrero.png" alt="" className="size-36 origin-bottom transition-transform duration-75 sm:size-44" />
                  {visto(4) && (
                    <>
                      <p className="bienvenida-entra text-3xl font-semibold tracking-tight">Gasparín</p>
                      <div className="flex flex-wrap justify-center gap-2">
                        {["mago", "contador", "entrometido"].map((p, i) => (
                          <span key={p} className="bienvenida-ficha" style={{ animationDelay: `${[0.9, 1.6, 2.6][i]}s` }}>{i === 2 ? "100 % " : "mitad "}{p}</span>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* Escena 1: logo */}
              {escena === 1 && (
                <div className="bienvenida-logo flex items-center gap-4">
                  <img src="/gaspar-logo-blanco.png" alt="Gaspar" className="h-14 w-auto sm:h-20" />
                  <span className="rounded-xl bg-white px-3 py-1 text-3xl font-bold text-primario sm:text-5xl">OS</span>
                </div>
              )}

              {/* Escena 2: los módulos */}
              {escena === 2 && (
                <div className="grid w-full grid-cols-2 gap-3 sm:grid-cols-3">
                  {MODULOS.map((m, i) => (
                    <div key={m} className="bienvenida-modulo" style={{ animationDelay: `${0.9 + i * 1.15}s` }}>{m}</div>
                  ))}
                </div>
              )}

              {/* Escena 3: rentabilidad al día */}
              {escena === 3 && (
                <div className="w-full max-w-md">
                  <p className="text-sm tracking-[.25em] text-white/60 uppercase">Rentabilidad real</p>
                  <div className="mt-4 h-4 overflow-hidden rounded-full bg-white/10">
                    <div className="h-full rounded-full bg-gradient-to-r from-azul to-verde transition-[width] duration-300" style={{ width: `${Math.min(100, desde(3) * 30)}%` }} />
                  </div>
                  <p className="mt-6 text-3xl font-semibold tracking-tight">Al día, sin perseguir el Excel</p>
                  {desde(3) > 3.4 && <p className="bienvenida-tacha mt-3 text-lg text-white/60">Excel_final_v7_ahora_si.xlsx</p>}
                </div>
              )}
            </div>

            <p aria-live="polite" className="min-h-14 max-w-xl text-lg text-white/85">{ESCENAS[fase === "final" ? 5 : escena].texto}</p>

            <div className={`flex flex-wrap justify-center gap-3 transition-opacity duration-500 ${visto(5) ? "opacity-100" : "pointer-events-none opacity-0"}`}>
              <button onClick={() => salir(true)} className="bienvenida-boton"><PlayCircle className="size-5" /> Arrancar el recorrido</button>
              <button onClick={() => salir(false)} className="rounded-full px-5 py-3 text-white/75 hover:text-white">Ahora no</button>
            </div>
          </>
        )}
      </div>

      <div className="absolute top-4 right-4 flex items-center gap-2">
        {fase === "corriendo" && (
          <button onClick={alternarMudo} aria-label={mudo ? "Activar sonido" : "Silenciar"} className="grid size-10 place-items-center rounded-full bg-white/10 hover:bg-white/20">
            {mudo ? <VolumeX className="size-5" /> : <Volume2 className="size-5" />}
          </button>
        )}
        {fase !== "final" && <button onClick={() => salir(false)} className="rounded-full bg-white/10 px-4 py-2 text-sm hover:bg-white/20">Saltar</button>}
      </div>
    </div>
  );
}
