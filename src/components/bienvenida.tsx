"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Calculator, Clock, FileCheck2, FileText, Filter, HandCoins, ListChecks, Lock, Moon, Pause, PiggyBank, Play, PlayCircle,
  Receipt, ShoppingCart, SkipForward, Sparkles, TriangleAlert, Users, Volume2, VolumeX, X, type LucideIcon,
} from "lucide-react";

// Bienvenida a Gaspar OS. Todo se dibuja a partir del segundo del audio (t), así que pausar y adelantar funcionan como un video.
// Los tiempos salen de la alineación que devuelve ElevenLabs al grabar el guion.
const ESCENAS = [
  { inicio: 0, titulo: "El Excel", texto: "¡Pará, pará, pará! Antes de entrar, dejame contarte algo. Todo esto empezó como el reemplazo de un Excel." },
  { inicio: 8.44, titulo: "Gaspar OS", texto: "Pero se nos fue de las manos… para bien. Lo que tenés adelante es Gaspar OS: el sistema operativo de toda la compañía." },
  { inicio: 17.89, titulo: "Todo Gaspar", texto: "Acá vive todo Gaspar: las propuestas, los presupuestos, las compras, los costos, la facturación y el cierre de cada evento. El tráfico de cada semana, las horas del equipo, los anticipos y la cartera." },
  { inicio: 34.59, titulo: "Conectado", texto: "Todo conectado. Cada costo que se aprueba mueve la rentabilidad real del proyecto. Y cada noche yo reviso todo y te aviso qué necesita atención." },
  { inicio: 45.55, titulo: "Lo que viene", texto: "Y esto apenas arranca: el embudo comercial, el costeo con inteligencia artificial y, más adelante, la gestión del equipo. Una nueva forma de operar Gaspar." },
  { inicio: 58.9, titulo: "Gasparín", texto: "Yo soy Gasparín: mitad mago, mitad contador y cien por ciento entrometido. Te voy a mostrar todo de corrido, como un video: lo podés pausar o adelantar cuando quieras." },
  { inicio: 73.39, titulo: "Datos de prueba", texto: "Un detalle: el sistema tiene datos de prueba. Todo lo que dice prueba es de mentira, para que veas cómo funciona. ¿Arrancamos?" },
];
const DURACION = 83.6;
const MODULOS: { nombre: string; icono: LucideIcon; t: number }[] = [
  { nombre: "Propuestas", icono: FileText, t: 19.91 },
  { nombre: "Presupuestos", icono: Calculator, t: 21.11 },
  { nombre: "Compras", icono: ShoppingCart, t: 22.61 },
  { nombre: "Costos", icono: Receipt, t: 23.71 },
  { nombre: "Facturación", icono: FileCheck2, t: 24.98 },
  { nombre: "Cierres", icono: Lock, t: 26.44 },
  { nombre: "Tráfico", icono: ListChecks, t: 28.43 },
  { nombre: "Horas", icono: Clock, t: 30.51 },
  { nombre: "Anticipos", icono: PiggyBank, t: 32.16 },
  { nombre: "Cartera", icono: HandCoins, t: 33.32 },
];
const FUTUROS: { nombre: string; icono: LucideIcon; t: number; angulo: number }[] = [
  { nombre: "Embudo comercial", icono: Filter, t: 47.79, angulo: 125 },
  { nombre: "Costeo con IA", icono: Sparkles, t: 49.68, angulo: 55 },
  { nombre: "Gestión del equipo", icono: Users, t: 54.06, angulo: -90 },
];
const AVISOS = [
  { texto: "Sobrecosto en una partida de montaje", t: 41.3 },
  { texto: "Propuesta sin respuesta hace 9 días", t: 42.1 },
  { texto: "3 legalizaciones por revisar", t: 42.9 },
];
const CELDAS = ["Partida", "Proveedor", "Valor", "Margen", "Montaje", "Audio Total", "$ 12.400.000", "28 %", "Catering", "Sabores", "$ 31.250.000", "=SUMA(C2:C9)", "Transporte", "¿?", "$ 4.800.000", "#¡REF!", "Luces", "pendiente", "$ 9.900.000", "v7_final", "Hotel", "llamar", "$ 18.000.000", "ojo"];

// Escenario de 1000 × 620 que se escala a la pantalla.
const W = 1000, H = 620, CX = 500, CY = 300;
const lim = (x: number) => Math.min(1, Math.max(0, x));
const tramo = (t: number, a: number, d: number) => lim((t - a) / d);
const suave = (x: number) => 1 - Math.pow(1 - x, 3);
const rebote = (x: number) => { const c = 1.70158; return x <= 0 ? 0 : 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const azar = (i: number) => { const x = Math.sin(i * 12.9898) * 43758.5453; return x - Math.floor(x); };
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export default function Bienvenida({ nombre, alTerminar }: { nombre: string; alTerminar: (arrancar: boolean) => void }) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const analizador = useRef<AnalyserNode | null>(null);
  const [fase, setFase] = useState<"portada" | "video">("portada");
  const [t, setT] = useState(0);
  const [pausado, setPausado] = useState(false);
  const [mudo, setMudo] = useState(false);
  const [voz, setVoz] = useState(0);
  const [escala, setEscala] = useState(1);
  const terminado = useRef(false);

  const salir = useCallback((arrancar: boolean) => {
    audio.current?.pause();
    alTerminar(arrancar);
  }, [alTerminar]);

  useEffect(() => {
    const medir = () => setEscala(Math.min(window.innerWidth / (W + 40), (window.innerHeight - 190) / H, 1.25));
    medir();
    window.addEventListener("resize", medir);
    return () => window.removeEventListener("resize", medir);
  }, []);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") salir(false);
      if (e.key === " " && fase === "video") { e.preventDefault(); alternar(); }
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  });

  useEffect(() => {
    if (fase !== "video") return;
    const datos = new Uint8Array(128);
    let id = 0;
    const cuadro = () => {
      const el = audio.current;
      if (el) {
        setT(el.currentTime);
        if (analizador.current && !el.paused) {
          analizador.current.getByteTimeDomainData(datos);
          let pico = 0;
          for (const v of datos) pico = Math.max(pico, Math.abs(v - 128));
          setVoz(Math.min(pico / 60, 1));
        } else setVoz(0);
      }
      id = requestAnimationFrame(cuadro);
    };
    id = requestAnimationFrame(cuadro);
    return () => cancelAnimationFrame(id);
  }, [fase]);

  function entrar() {
    const el = new Audio("/gasparin/bienvenida.mp3");
    el.onended = () => { if (!terminado.current) { terminado.current = true; setTimeout(() => salir(true), 900); } };
    el.onpause = () => setPausado(true);
    el.onplay = () => setPausado(false);
    audio.current = el;
    try {
      const ctx = new AudioContext();
      const fuente = ctx.createMediaElementSource(el);
      const a = ctx.createAnalyser();
      a.fftSize = 256;
      fuente.connect(a);
      a.connect(ctx.destination);
      analizador.current = a;
    } catch { /* sin Web Audio el sombrero no rebota con la voz */ }
    setFase("video");
    el.play().catch(() => setPausado(true));
  }

  function alternar() {
    const el = audio.current;
    if (!el) return;
    if (el.paused) { if (el.ended) el.currentTime = 0; el.play(); } else el.pause();
  }

  function ir(s: number) {
    if (!audio.current) return;
    audio.current.currentTime = Math.max(0, Math.min(DURACION - 0.2, s));
    setT(audio.current.currentTime);
  }

  const escena = ESCENAS.reduce((n, e, i) => (t >= e.inicio ? i : n), 0);

  if (fase === "portada") {
    return (
      <div role="dialog" aria-modal="true" aria-label="Bienvenida a Gaspar OS" className="bienvenida fixed inset-0 z-[90] grid place-items-center overflow-hidden text-white">
        <Estrellas />
        <div className="relative flex flex-col items-center gap-8 px-6 text-center">
          <div className="relative grid size-40 place-items-center">
            <span className="absolute inset-0 rounded-full bg-primario/40 blur-2xl" />
            <span className="bienvenida-anillo absolute inset-2 rounded-full border border-white/20" />
            <img src="/sombrero.png" alt="" className="bienvenida-flota relative size-24" />
          </div>
          <div>
            <p className="text-sm tracking-[.3em] text-white/60 uppercase">Hola, {nombre}</p>
            <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-6xl">Bienvenido a Gaspar <span className="bg-gradient-to-r from-azul to-verde bg-clip-text text-transparent">OS</span></h1>
          </div>
          <button autoFocus onClick={entrar} className="bienvenida-boton"><PlayCircle className="size-5" /> Entrar</button>
          <p className="text-xs text-white/50">Sube el volumen: Gasparín tiene algo que contarte. Dura poco más de un minuto.</p>
        </div>
        <button onClick={() => salir(false)} aria-label="Cerrar la bienvenida" className="absolute top-4 right-4 grid size-10 place-items-center rounded-full bg-white/10 hover:bg-white/20"><X className="size-5" /></button>
      </div>
    );
  }

  // ---- Valores del cuadro actual ----
  const salidaSistema = 1 - tramo(t, 58.9, 1.2);
  const nucleoEntra = suave(tramo(t, 8.6, 1.8));
  const nucleoTam = (150 + 30 * Math.sin(t * 2)) * nucleoEntra * (1 - 0.35 * suave(tramo(t, 17.9, 1.6))) * (1 + 0.25 * Math.exp(-Math.pow((t - 56.8) * 3, 2)));
  const giro = t * 4; // grados por segundo de la órbita
  // En "lo que viene" la órbita se encoge para darle espacio al anillo de afuera.
  const encoge = suave(tramo(t, 45.6, 1.4));
  const rx = 375 - 75 * encoge, ry = 205 - 45 * encoge;
  const nodos = MODULOS.map((m, i) => {
    const ang = ((-90 + i * 36 + giro) * Math.PI) / 180;
    return { ...m, x: CX + rx * Math.cos(ang), y: CY + ry * Math.sin(ang), p: rebote(tramo(t, m.t - 0.15, 0.55)) };
  });
  const conexion = tramo(t, 34.7, 1.4) * salidaSistema;
  const futuros = FUTUROS.map((f) => {
    const ang = (f.angulo * Math.PI) / 180;
    return { ...f, x: CX + 470 * Math.cos(ang), y: CY + 268 * Math.sin(ang), p: rebote(tramo(t, f.t - 0.1, 0.6)) };
  });
  const anilloFuturo = tramo(t, 45.7, 1.5) * salidaSistema;
  const rentab = tramo(t, 38.2, 0.6) * (1 - tramo(t, 45.4, 0.6));
  const arco = suave(tramo(t, 38.5, 2.6));
  const sombrero = t >= 58.9;
  const caida = tramo(t, 59.0, 1.0);
  const sombreroY = sombrero ? -420 * (1 - rebote(caida)) : 0;
  const sello = tramo(t, 75.9, 0.35);

  return (
    <div role="dialog" aria-modal="true" aria-label="Bienvenida a Gaspar OS" className={`bienvenida fixed inset-0 z-[90] overflow-hidden text-white ${pausado ? "bienvenida-pausada" : ""}`}>
      <Estrellas />
      <div className="absolute inset-x-0 top-0 bottom-[150px] grid place-items-center">
        <div className="relative" style={{ width: W, height: H, transform: `scale(${escala})` }} aria-hidden>
          {/* Escena 1: el Excel que se desarma */}
          {t < 10.5 && (
            <div className="absolute" style={{ left: CX - 330, top: CY - 150, width: 660, opacity: tramo(t, 0.2, 0.6) }}>
              <div className="mb-2 flex items-center gap-2 text-sm text-white/70" style={{ opacity: 1 - tramo(t, 6.4, 0.8) }}>
                <span className="rounded bg-[#1d6f42] px-1.5 py-0.5 text-xs font-bold text-white">X</span> Presupuesto_FINAL_v7_ahora_si.xlsx
              </div>
              <div className="grid grid-cols-4 gap-px">
                {CELDAS.map((c, i) => {
                  const entra = suave(tramo(t, 0.4 + i * 0.09, 0.4));
                  const sale = suave(tramo(t, 6.6 + azar(i) * 0.8, 1.2));
                  const junta = suave(tramo(t, 8.5 + azar(i + 7) * 0.5, 1.4));
                  const dx = (azar(i + 3) - 0.5) * 900, dy = (azar(i + 5) - 0.5) * 600;
                  const col = i % 4, fila = Math.floor(i / 4);
                  const hx = CX - (CX - 330 + col * 165 + 82), hy = CY - (CY - 150 + 30 + fila * 37 + 17);
                  const x = dx * sale + (hx - dx) * junta, y = dy * sale + (hy - dy) * junta;
                  return (
                    <div key={i} className={`truncate px-2 py-2 text-[13px] ${fila === 0 ? "bg-[#1d6f42] font-semibold text-white" : c.startsWith("#") ? "bg-white/95 font-semibold text-error" : "bg-white/90 text-[#1f2933]"}`}
                      style={{ opacity: entra * (1 - junta), transform: `translate(${x}px, ${y}px) rotate(${(azar(i + 9) - 0.5) * 120 * sale * (1 - junta)}deg) scale(${1 - 0.6 * junta})` }}>
                      {c}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Conexiones entre los módulos y el núcleo */}
          <svg className="absolute inset-0" width={W} height={H}>
            <defs>
              <linearGradient id="bv-linea" x1="0" x2="1"><stop offset="0" stopColor="#24b9e3" /><stop offset="1" stopColor="#93c121" /></linearGradient>
            </defs>
            {t > 17.9 && (
              <ellipse cx={CX} cy={CY} rx={rx} ry={ry} fill="none" stroke="rgb(255 255 255 / .12)" strokeWidth="1.5" opacity={tramo(t, 18, 1) * salidaSistema} />
            )}
            {anilloFuturo > 0 && (
              <ellipse cx={CX} cy={CY} rx={470} ry={268} fill="none" stroke="rgb(255 255 255 / .35)" strokeWidth="1.5" strokeDasharray="6 10" strokeDashoffset={-t * 20} opacity={anilloFuturo} />
            )}
            {conexion > 0 && nodos.map((n, i) => (
              <g key={n.nombre} opacity={conexion}>
                <line x1={CX} y1={CY} x2={n.x} y2={n.y} stroke="url(#bv-linea)" strokeWidth="1.5" strokeDasharray="4 8" strokeDashoffset={-t * 40} opacity=".7" />
                <line x1={n.x} y1={n.y} x2={nodos[(i + 1) % nodos.length].x} y2={nodos[(i + 1) % nodos.length].y} stroke="rgb(255 255 255 / .18)" strokeWidth="1" />
                {[0, 0.5].map((d) => {
                  const k = (t * 0.6 + azar(i) + d) % 1;
                  return <circle key={d} cx={n.x + (CX - n.x) * k} cy={n.y + (CY - n.y) * k} r="3.5" fill="#93c121" opacity={Math.sin(k * Math.PI)} />;
                })}
              </g>
            ))}
          </svg>

          {/* Núcleo: Gaspar OS */}
          {t > 8.4 && salidaSistema > 0 && (
            <div className="absolute grid place-items-center rounded-full" style={{
              left: CX - nucleoTam, top: CY - nucleoTam, width: nucleoTam * 2, height: nucleoTam * 2, opacity: salidaSistema,
              background: "radial-gradient(circle at 50% 45%, rgb(255 255 255 / .95) 0%, rgb(160 110 255 / .85) 18%, rgb(130 41 210 / .55) 45%, rgb(36 185 227 / .15) 70%, transparent 72%)",
              boxShadow: "0 0 120px 30px rgb(130 41 210 / .45)",
            }}>
              {[0, 1, 2].map((k) => {
                const f = (t * 0.45 + k / 3) % 1;
                return <span key={k} className="absolute rounded-full border border-white/40" style={{ inset: `${-f * 60}px`, opacity: (1 - f) * 0.7 }} />;
              })}
              <div className="relative flex flex-col items-center" style={{ opacity: tramo(t, 12.6, 0.8) * (1 - rentab), transform: `scale(${0.6 + 0.4 * rebote(tramo(t, 12.6, 0.9))})` }}>
                <img src="/gaspar-logo-blanco.png" alt="" className="h-12 w-auto drop-shadow-[0_2px_10px_rgb(60_10_120/.6)]" />
                <span className="mt-2 rounded-lg bg-white px-3 py-0.5 text-2xl font-bold text-primario shadow-lg">OS</span>
              </div>
              {rentab > 0 && (
                <div className="absolute flex flex-col items-center" style={{ opacity: rentab }}>
                  <svg width="170" height="100" viewBox="0 0 170 100">
                    <path d="M15 90 A70 70 0 0 1 155 90" fill="none" stroke="rgb(255 255 255 / .25)" strokeWidth="12" strokeLinecap="round" />
                    <path d="M15 90 A70 70 0 0 1 155 90" fill="none" stroke="url(#bv-linea)" strokeWidth="12" strokeLinecap="round" strokeDasharray="220" strokeDashoffset={220 * (1 - 0.72 * arco)} />
                  </svg>
                  <p className="-mt-3 rounded-full bg-[#1a0b36]/80 px-3 py-1 text-sm font-bold tracking-wide whitespace-nowrap text-white uppercase">Rentabilidad real</p>
                  <p className="mt-1 text-xs font-semibold text-white">al día</p>
                </div>
              )}
            </div>
          )}

          {/* Módulos en órbita */}
          {nodos.map((n) => n.p > 0 && (
            <div key={n.nombre} className="absolute flex items-center gap-2 rounded-full border border-white/25 bg-white/10 py-1.5 pr-3.5 pl-1.5 text-[15px] font-semibold whitespace-nowrap backdrop-blur-md"
              style={{ left: n.x, top: n.y, opacity: Math.min(1, n.p) * salidaSistema, transform: `translate(-50%, -50%) scale(${n.p})`, boxShadow: t - n.t < 1.2 ? "0 0 32px rgb(147 193 33 / .7)" : "0 4px 24px rgb(0 0 0 / .25)" }}>
              <span className="grid size-8 place-items-center rounded-full bg-gradient-to-br from-azul to-primario"><n.icono className="size-4" /></span>
              {n.nombre}
            </div>
          ))}

          {/* Lo que viene */}
          {futuros.map((f) => f.p > 0 && (
            <div key={f.nombre} className="absolute flex items-center gap-2 rounded-full border border-dashed border-white/50 bg-[#1a0b36]/80 py-1.5 pr-3.5 pl-1.5 text-[15px] font-semibold whitespace-nowrap"
              style={{ left: f.x, top: f.y, opacity: Math.min(1, f.p) * salidaSistema, transform: `translate(-50%, -50%) scale(${f.p})` }}>
              <span className="grid size-8 place-items-center rounded-full border border-dashed border-white/60"><f.icono className="size-4" /></span>
              {f.nombre}
              <span className="rounded-full bg-verde/25 px-2 py-0.5 text-[11px] text-verde">pronto</span>
            </div>
          ))}

          {/* Avisos de la noche */}
          {t > 40.8 && t < 46.2 && (
            <div className="absolute right-0 top-6 flex w-80 flex-col gap-2" style={{ opacity: 1 - tramo(t, 45.4, 0.7) }}>
              <p className="flex items-center gap-2 text-sm text-white/70" style={{ opacity: tramo(t, 40.9, 0.4) }}><Moon className="size-4" /> Revisión de anoche</p>
              {AVISOS.map((a) => (
                <div key={a.texto} className="flex items-center gap-2 rounded-xl bg-white px-3 py-2.5 text-sm font-medium text-texto shadow-2xl"
                  style={{ opacity: tramo(t, a.t, 0.3), transform: `translateX(${(1 - suave(tramo(t, a.t, 0.45))) * 120}px)` }}>
                  <TriangleAlert className="size-4 shrink-0 text-alerta" /> {a.texto}
                </div>
              ))}
            </div>
          )}

          {/* Gasparín */}
          {sombrero && (
            <div className="absolute flex flex-col items-center" style={{ left: CX, top: CY - 150, transform: `translate(-50%, ${sombreroY}px)` }}>
              <div className="relative grid size-56 place-items-center">
                <span className="absolute inset-4 rounded-full bg-primario/50 blur-3xl" />
                <img src="/sombrero.png" alt="" className="relative size-44 origin-bottom drop-shadow-[0_0_2px_#fff] drop-shadow-[0_0_30px_rgb(255_255_255/.45)]"
                  style={{ transform: `scale(${1 + voz * 0.13}, ${1 - voz * 0.07}) rotate(${(voz * 7 - (caida < 1 ? (1 - caida) * 25 : 0)).toFixed(1)}deg)` }} />
              </div>
              <p className="text-5xl font-semibold tracking-tight" style={{ opacity: tramo(t, 59.6, 0.5) }}>Gasparín</p>
              <div className="mt-4 flex gap-2" style={{ opacity: 1 - tramo(t, 75.7, 0.4) }}>
                {[["mitad mago", 60.4], ["mitad contador", 61.55], ["100 % entrometido", 63.2]].map(([txt, ti]) => (
                  <span key={txt} className="rounded-full border border-verde/60 bg-verde/20 px-4 py-1.5 text-base"
                    style={{ opacity: tramo(t, ti as number, 0.25), transform: `scale(${rebote(tramo(t, ti as number, 0.45))})` }}>{txt}</span>
                ))}
              </div>
              {t > 68.2 && (
                <div className="mt-6 flex w-80 items-center gap-3 rounded-full bg-white/10 px-4 py-2.5" style={{ opacity: tramo(t, 68.2, 0.4) * (1 - tramo(t, 73.2, 0.5)) }}>
                  {Math.floor(t * 1.2) % 2 ? <Pause className="size-5" /> : <Play className="size-5" />}
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/20"><div className="h-full rounded-full bg-gradient-to-r from-azul to-verde" style={{ width: `${tramo(t, 68.3, 4.8) * 100}%` }} /></div>
                </div>
              )}
            </div>
          )}

          {/* Sello de datos de prueba */}
          {sello > 0 && (
            <div className="absolute rounded-2xl border-[5px] border-[#ff6b6b] px-8 py-3 text-5xl font-black tracking-wider whitespace-nowrap text-[#ff6b6b] uppercase"
              style={{ left: CX, top: CY + 215, opacity: Math.min(1, sello * 1.5), transform: `translate(-50%, -50%) rotate(-9deg) scale(${3 - 2 * suave(sello)})`, boxShadow: "inset 0 0 0 2px rgb(255 107 107 / .4)" }}>
              Datos de prueba
            </div>
          )}
        </div>
      </div>

      {/* Subtítulos y controles, como un video */}
      <div className="absolute inset-x-0 bottom-0 px-4 pb-4 sm:px-10">
        <p aria-live="polite" className="mx-auto mb-4 min-h-12 max-w-3xl text-center text-base text-white/90 sm:text-lg">{ESCENAS[escena].texto}</p>
        <div className="mx-auto flex max-w-4xl items-center gap-3 rounded-2xl bg-black/35 px-3 py-2.5 backdrop-blur-md">
          <button onClick={alternar} aria-label={pausado ? "Reproducir" : "Pausar"} className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-primario hover:scale-105">
            {pausado ? <Play className="size-5" /> : <Pause className="size-5" />}
          </button>
          <Linea t={t} duracion={DURACION} capitulos={ESCENAS.map((e) => ({ inicio: e.inicio, titulo: e.titulo }))} alIr={ir} />
          <span className="shrink-0 text-xs tabular-nums text-white/70">{mmss(t)} / {mmss(DURACION)}</span>
          <button onClick={() => { const m = !mudo; setMudo(m); if (audio.current) audio.current.muted = m; }} aria-label={mudo ? "Activar sonido" : "Silenciar"} className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-white/15">
            {mudo ? <VolumeX className="size-5" /> : <Volume2 className="size-5" />}
          </button>
          <button onClick={() => salir(true)} className="hidden shrink-0 items-center gap-1.5 rounded-full bg-white/15 px-3 py-2 text-sm hover:bg-white/25 sm:flex"><SkipForward className="size-4" /> Ir al recorrido</button>
          <button onClick={() => salir(false)} aria-label="Cerrar" className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-white/15"><X className="size-5" /></button>
        </div>
      </div>
    </div>
  );
}

// Línea de tiempo con capítulos: se toca o se arrastra para adelantar.
export function Linea({ t, duracion, capitulos, alIr, oscura = true }: {
  t: number; duracion: number; capitulos: { inicio: number; titulo: string }[]; alIr: (s: number) => void; oscura?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [sobre, setSobre] = useState<number | null>(null);
  const segundo = (x: number) => {
    const r = ref.current!.getBoundingClientRect();
    return lim((x - r.left) / r.width) * duracion;
  };
  const cap = (s: number) => capitulos.reduce((n, c, i) => (s >= c.inicio ? i : n), 0);
  return (
    <div
      ref={ref}
      role="slider"
      tabIndex={0}
      aria-label="Línea de tiempo"
      aria-valuemin={0}
      aria-valuemax={Math.round(duracion)}
      aria-valuenow={Math.round(t)}
      aria-valuetext={`${mmss(t)}, ${capitulos[cap(t)]?.titulo ?? ""}`}
      className="group relative flex h-8 min-w-0 flex-1 cursor-pointer items-center"
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); alIr(segundo(e.clientX)); }}
      onPointerMove={(e) => { setSobre(segundo(e.clientX)); if (e.buttons === 1) alIr(segundo(e.clientX)); }}
      onPointerLeave={() => setSobre(null)}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") alIr(t + 5);
        if (e.key === "ArrowLeft") alIr(t - 5);
      }}
    >
      <div className="flex h-1.5 w-full gap-[3px] transition-[height] group-hover:h-2.5">
        {capitulos.map((c, i) => {
          const fin = capitulos[i + 1]?.inicio ?? duracion;
          const lleno = lim((t - c.inicio) / (fin - c.inicio));
          return (
            <div key={i} className={`relative h-full overflow-hidden rounded-full ${oscura ? "bg-white/25" : "bg-primario/15"}`} style={{ flexGrow: fin - c.inicio, flexBasis: 0 }}>
              <div className={`h-full ${oscura ? "bg-gradient-to-r from-azul to-verde" : "bg-primario"}`} style={{ width: `${lleno * 100}%` }} />
            </div>
          );
        })}
      </div>
      <span className={`pointer-events-none absolute size-3.5 -translate-x-1/2 rounded-full shadow ${oscura ? "bg-white" : "bg-primario"}`} style={{ left: `${(t / duracion) * 100}%` }} />
      {sobre !== null && (
        <span className="pointer-events-none absolute bottom-8 -translate-x-1/2 rounded-md bg-oscuro px-2 py-1 text-xs whitespace-nowrap text-white shadow-lg" style={{ left: `${(sobre / duracion) * 100}%` }}>
          {capitulos[cap(sobre)]?.titulo} · {mmss(sobre)}
        </span>
      )}
    </div>
  );
}

function Estrellas() {
  return (
    <div aria-hidden className="absolute inset-0">
      {Array.from({ length: 40 }, (_, i) => (
        <span key={i} className="bienvenida-chispa" style={{ left: `${azar(i) * 100}%`, top: `${azar(i + 50) * 100}%`, width: 1 + (i % 3) * 1.5, height: 1 + (i % 3) * 1.5, animationDuration: `${2 + (i % 5)}s`, animationDelay: `${(i % 7) * 0.4}s` }} />
      ))}
    </div>
  );
}
