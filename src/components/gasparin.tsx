"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Bienvenida from "@/components/bienvenida";
import { Loader2, MessageSquarePlus, Minus, Pause, Play, PlayCircle, Send, SkipBack, SkipForward, Trash2, Volume2, VolumeX, X } from "lucide-react";
import { Linea } from "@/components/bienvenida";
import { preguntaPara } from "@/lib/gasparin/preguntas";

type Paso = { titulo: string; texto: string; audio?: string; duracion: number; ruta?: string; resaltar?: string; senal?: string; pregunta?: string };
type Mensaje = { rol: "usuario" | "gasparin"; texto: string; ruta?: string; en: string; acciones?: Accion[] };
type Accion = { tipo: "navegar" | "ofrecer" | "resaltar" | "recorrido"; valor: string; etiqueta: string };
type Avance = { recorrido: string; paso: number; estado: "en_curso" | "terminado" | "descartado" };
type Estado = {
  nombre: string;
  puedeLimpiar: boolean;
  preguntadas: string[];
  mensajes: Mensaje[];
  avance: Avance[];
  recorridos: Record<string, { id: string; nombre: string; pasos: Paso[] }>;
  pendiente: string | null;
};

const TIPOS = [
  { clave: "opinion", texto: "Opinión" },
  { clave: "idea", texto: "Idea" },
  { clave: "error", texto: "Error" },
  { clave: "duda", texto: "Duda" },
] as const;

const rutaActual = () => window.location.pathname + window.location.search;
const normal = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase();
const visible = (el: Element) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden";

// Busca en la pantalla lo que hay que iluminar: "sel:css" o "texto:Título, botón o enlace".
function buscar(objetivo: string): HTMLElement | null {
  if (objetivo.startsWith("sel:")) {
    return ([...document.querySelectorAll(objetivo.slice(4))] as HTMLElement[]).find(visible) ?? null;
  }
  const t = normal(objetivo.replace(/^texto:/, ""));
  if (!t) return null;
  const candidatos = ([...document.querySelectorAll("#contenido :is(h1,h2,h3,a,button,label,p,span), #menu-principal a")] as HTMLElement[]).filter(visible);
  const el = candidatos.find((c) => normal(c.innerText) === t) ?? candidatos.find((c) => normal(c.innerText).startsWith(t));
  if (!el) return null;
  if (el.matches("a, button")) return el;
  const boton = el.closest("a, button") as HTMLElement | null;
  if (boton) return boton;
  const tarjeta = el.closest(".tarjeta") as HTMLElement | null;
  return tarjeta && tarjeta.offsetHeight < window.innerHeight * 0.7 ? tarjeta : el;
}

// Lo que se ve en la pantalla, para que Gasparín sepa de qué le hablan.
function leerPantalla(): string {
  const vistos = new Set<string>();
  const lineas: string[] = [];
  for (const el of document.querySelectorAll("#contenido :is(h1,h2,h3,a,button,label), #menu-principal a")) {
    if (!visible(el)) continue;
    const t = (el as HTMLElement).innerText.replace(/\s+/g, " ").trim();
    if (!t || t.length > 80 || vistos.has(t)) continue;
    vistos.add(t);
    lineas.push(`${el.tagName === "A" ? "enlace" : el.tagName === "BUTTON" ? "botón" : el.tagName === "LABEL" ? "campo" : "título"}: ${t}`);
    if (lineas.length >= 150) break;
  }
  return lineas.join("\n");
}

// Ilumina un elemento: oscurece el resto de la pantalla y pone una señal al lado.
function Resaltado({ objetivo, senal, alCerrar }: { objetivo: string; senal?: string; alCerrar: () => void }) {
  const [caja, setCaja] = useState<DOMRect | null>(null);
  useEffect(() => {
    let el: HTMLElement | null = null;
    let cuadro = 0;
    let intentos = 0;
    let vivo = true;
    const seguir = () => {
      if (!vivo) return;
      if (el && el.isConnected) setCaja(el.getBoundingClientRect());
      cuadro = requestAnimationFrame(seguir);
    };
    const encontrar = () => {
      if (!vivo) return;
      el = buscar(objetivo);
      if (el) {
        el.scrollIntoView({ block: "center", behavior: "smooth" });
        seguir();
      } else if (intentos++ < 30) setTimeout(encontrar, 200);
      else alCerrar();
    };
    encontrar();
    const cerrar = (e: Event) => {
      if (e instanceof KeyboardEvent && e.key !== "Escape") return;
      if (e.target instanceof Element && e.target.closest("#gasparin")) return;
      alCerrar();
    };
    const t = setTimeout(() => {
      window.addEventListener("pointerdown", cerrar);
      window.addEventListener("keydown", cerrar);
    }, 300);
    return () => {
      vivo = false;
      cancelAnimationFrame(cuadro);
      clearTimeout(t);
      window.removeEventListener("pointerdown", cerrar);
      window.removeEventListener("keydown", cerrar);
    };
  }, [objetivo, alCerrar]);
  if (!caja) return null;
  const m = 6;
  const abajo = caja.bottom + 64 < window.innerHeight;
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[60]">
      <div
        className="gasparin-foco absolute rounded-[14px]"
        style={{ left: caja.left - m, top: caja.top - m, width: caja.width + m * 2, height: caja.height + m * 2 }}
      />
      {senal && (
        <div
          className="absolute max-w-64 rounded-xl bg-primario px-3 py-1.5 text-sm font-semibold text-white shadow-lg"
          style={{ left: Math.max(8, Math.min(caja.left, window.innerWidth - 270)), top: abajo ? caja.bottom + m + 10 : caja.top - m - 44 }}
        >
          {senal}
        </div>
      )}
    </div>
  );
}

function Avatar({ grande, habla }: { grande?: boolean; habla?: boolean }) {
  return (
    <span className={`grid shrink-0 place-items-center rounded-full bg-white shadow-[0_2px_8px_rgb(76_29_149/.25)] ring-1 ring-primario/20 ${grande ? "size-10" : "size-7"}`}>
      <img src="/sombrero.png" alt="" className={`${grande ? "size-6" : "size-4"} ${habla ? "gasparin-habla" : ""}`} />
    </span>
  );
}

export default function Gasparin() {
  const router = useRouter();
  const ruta = usePathname();
  const [estado, setEstado] = useState<Estado | null>(null);
  const [abierto, setAbierto] = useState(false);
  const [recorrido, setRecorrido] = useState<{ id: string; paso: number } | null>(null);
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [texto, setTexto] = useState("");
  const [comentario, setComentario] = useState<null | (typeof TIPOS)[number]["clave"]>(null);
  const [respuestaPaso, setRespuestaPaso] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [foco, setFoco] = useState<{ objetivo: string; senal?: string; ruta: string } | null>(null);
  const [bienvenida, setBienvenida] = useState(false);
  const [mudo, setMudo] = useState(false);
  const [habla, setHabla] = useState(false);
  const [reproduciendo, setReproduciendo] = useState(true);
  const [tPaso, setTPaso] = useState(0);
  const voz = useRef<HTMLAudioElement | null>(null);
  const espera = useRef<ReturnType<typeof setTimeout> | null>(null);
  const alTerminarPaso = useRef<() => void>(() => {});

  // El recorrido corre como un video: cada paso se narra y, al terminar el audio, pasa solo al siguiente.
  const callar = useCallback(() => {
    if (espera.current) clearTimeout(espera.current);
    if (voz.current) { voz.current.onended = null; voz.current.pause(); }
    voz.current = null;
    setHabla(false);
  }, []);
  const hablar = useCallback((src: string | undefined, desde = 0, sonar = true) => {
    callar();
    setTPaso(desde);
    if (!src) return;
    const a = new Audio(src);
    a.muted = localStorage.getItem("gasparin-mudo") === "1";
    a.onplay = () => setHabla(true);
    a.onpause = () => setHabla(false);
    a.onended = () => { setHabla(false); espera.current = setTimeout(() => alTerminarPaso.current(), 700); };
    if (desde) a.addEventListener("loadedmetadata", () => { a.currentTime = desde; }, { once: true });
    voz.current = a;
    if (sonar) a.play().catch(() => { setHabla(false); setReproduciendo(false); });
  }, [callar]);
  useEffect(() => setMudo(localStorage.getItem("gasparin-mudo") === "1"), []);
  useEffect(() => callar, [callar]);
  useEffect(() => {
    if (!habla) return;
    let id = 0;
    const cuadro = () => { if (voz.current) setTPaso(voz.current.currentTime); id = requestAnimationFrame(cuadro); };
    id = requestAnimationFrame(cuadro);
    return () => cancelAnimationFrame(id);
  }, [habla]);
  const lista = useRef<HTMLDivElement>(null);

  const cerrarFoco = useCallback(() => setFoco(null), []);

  // Primer ingreso: abre el panel y ofrece la presentación. En celular el sistema está bloqueado y Gasparín no arranca.
  useEffect(() => {
    if (window.matchMedia("(max-width: 1023.98px)").matches) return;
    fetch("/api/gasparin").then((r) => (r.ok ? r.json() : null)).then((d: Estado | null) => {
      if (!d) return;
      setEstado(d);
      setMensajes(d.mensajes);
      const enCurso = d.avance.find((a) => a.estado === "en_curso");
      const guardado = localStorage.getItem("gasparin-abierto");
      if (enCurso && sessionStorage.getItem("gasparin-recorrido")) setRecorrido(JSON.parse(sessionStorage.getItem("gasparin-recorrido")!));
      if (d.pendiente === "presentacion" && !enCurso && localStorage.getItem("gasparin-bienvenida") !== "vista") setBienvenida(true);
      setAbierto(d.pendiente ? true : guardado === null ? window.innerWidth >= 1280 : guardado === "1");
    });
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("gasparin-abierto", abierto);
    if (estado) localStorage.setItem("gasparin-abierto", abierto ? "1" : "0");
  }, [abierto, estado]);

  useEffect(() => {
    if (recorrido) sessionStorage.setItem("gasparin-recorrido", JSON.stringify(recorrido));
    else sessionStorage.removeItem("gasparin-recorrido");
  }, [recorrido]);

  useEffect(() => {
    lista.current?.scrollTo({ top: lista.current.scrollHeight, behavior: "smooth" });
  }, [mensajes, enviando]);

  // Etapa de validación: después de un rato en una pantalla, Gasparín pregunta qué le parece (una vez por pantalla y persona).
  useEffect(() => {
    if (!estado || bienvenida || recorrido || enviando) return;
    const pres = estado.avance.find((a) => a.recorrido === "presentacion");
    if (pres?.estado === "en_curso" || (!pres && estado.pendiente)) return;
    const p = preguntaPara(ruta);
    if (!p || estado.preguntadas.includes(p.clave)) return;
    const ultima = Number(sessionStorage.getItem("gasparin-ultima-pregunta") ?? 0);
    const demora = Math.max(45_000, ultima + 180_000 - Date.now());
    const id = setTimeout(async () => {
      const r = await fetch("/api/gasparin/pregunta", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pantalla: p.clave, ruta: rutaActual() }) });
      if (!r.ok) return;
      const { texto } = (await r.json()) as { texto: string };
      sessionStorage.setItem("gasparin-ultima-pregunta", String(Date.now()));
      setEstado((e) => e && { ...e, preguntadas: [...e.preguntadas, p.clave] });
      setMensajes((m) => [...m, { rol: "gasparin", texto, en: new Date().toISOString() }]);
      setAbierto(true);
    }, demora);
    return () => clearTimeout(id);
  }, [estado, bienvenida, recorrido, ruta, enviando]);

  // El foco se aplica cuando la pantalla de destino ya cargó.
  const focoActivo = foco && (foco.ruta === ruta || foco.ruta.split("?")[0] === ruta) ? foco : null;

  const ir = useCallback((destino: string) => {
    if (destino !== rutaActual()) router.push(destino);
  }, [router]);

  const pasos = recorrido && estado ? estado.recorridos[recorrido.id]?.pasos ?? [] : [];
  const paso = recorrido ? pasos[recorrido.paso] : undefined;

  const mostrarPaso = useCallback((id: string, n: number, desde = 0, sonar = true) => {
    if (!estado) return;
    const p = estado.recorridos[id]?.pasos[n];
    if (!p) return;
    setRecorrido({ id, paso: n });
    setRespuestaPaso("");
    setReproduciendo(sonar);
    hablar(p.audio, desde, sonar);
    const destino = p.ruta ?? rutaActual();
    if (p.ruta) ir(p.ruta);
    setFoco(p.resaltar ? { objetivo: p.resaltar, senal: p.senal, ruta: destino } : null);
    fetch("/api/gasparin/recorrido", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ recorrido: id, paso: n }) });
  }, [estado, ir, hablar]);

  alTerminarPaso.current = () => {
    if (recorrido && recorrido.paso < pasos.length - 1) mostrarPaso(recorrido.id, recorrido.paso + 1);
    else setReproduciendo(false);
  };

  // Controles del reproductor.
  const inicios = pasos.reduce<number[]>((acc, p, i) => [...acc, i ? acc[i - 1] + pasos[i - 1].duracion : 0], []);
  const total = pasos.reduce((s, p) => s + p.duracion, 0);
  function alternar() {
    if (!recorrido) return;
    const a = voz.current;
    if (reproduciendo) { setReproduciendo(false); a?.pause(); if (espera.current) clearTimeout(espera.current); return; }
    setReproduciendo(true);
    if (a && !a.ended) a.play().catch(() => setReproduciendo(false));
    else if (recorrido.paso < pasos.length - 1 && a?.ended) mostrarPaso(recorrido.id, recorrido.paso + 1);
    else mostrarPaso(recorrido.id, recorrido.paso);
  }
  function irA(seg: number) {
    if (!recorrido) return;
    const n = Math.max(0, inicios.findLastIndex((ini) => seg >= ini));
    const desde = Math.max(0, Math.min(seg - inicios[n], pasos[n].duracion - 0.3));
    if (n === recorrido.paso && voz.current) { voz.current.currentTime = desde; setTPaso(desde); if (reproduciendo && voz.current.paused) voz.current.play(); }
    else mostrarPaso(recorrido.id, n, desde, reproduciendo);
  }
  function alternarMudo() {
    const m = !mudo;
    setMudo(m);
    localStorage.setItem("gasparin-mudo", m ? "1" : "0");
    if (voz.current) voz.current.muted = m;
  }

  function terminar(estadoFinal: "terminado" | "descartado") {
    if (!recorrido || !estado) return;
    fetch("/api/gasparin/recorrido", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ recorrido: recorrido.id, paso: recorrido.paso, estado: estadoFinal }) });
    setEstado({ ...estado, pendiente: null, avance: [...estado.avance.filter((a) => a.recorrido !== recorrido.id), { recorrido: recorrido.id, paso: recorrido.paso, estado: estadoFinal }] });
    setRecorrido(null);
    setFoco(null);
    callar();
  }

  function ejecutar(acciones: Accion[] = []) {
    const nav = acciones.find((a) => a.tipo === "navegar");
    if (nav) ir(nav.valor);
    const res = acciones.find((a) => a.tipo === "resaltar");
    if (res) setFoco({ objetivo: res.valor, senal: res.etiqueta || undefined, ruta: nav?.valor ?? rutaActual() });
    const rec = acciones.find((a) => a.tipo === "recorrido");
    if (rec) mostrarPaso(rec.valor, 0);
  }

  async function enviar(e?: React.FormEvent) {
    e?.preventDefault();
    const t = texto.trim();
    if (!t || enviando) return;
    setErrorMsg(null);
    setTexto("");
    const ahora = new Date().toISOString();
    setMensajes((m) => [...m, { rol: "usuario", texto: t, en: ahora }]);
    setEnviando(true);
    try {
      const r = comentario
        ? await fetch("/api/gasparin/feedback", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tipo: comentario, texto: t, ruta: rutaActual() }) })
        : await fetch("/api/gasparin/mensaje", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ texto: t, ruta: rutaActual(), pantalla: leerPantalla(), recorrido: recorrido?.id ?? null }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error ?? "No pude responder.");
      const acciones: Accion[] = d.acciones ?? [];
      setMensajes((m) => [...m, { rol: "gasparin", texto: d.respuesta, en: new Date().toISOString(), acciones: acciones.filter((a) => a.tipo === "ofrecer" && !acciones.some((n) => n.tipo === "navegar" && n.valor === a.valor)) }]);
      setComentario(null);
      ejecutar(acciones);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "No pude responder. Intenta de nuevo.");
      setTexto(t);
      setMensajes((m) => m.slice(0, -1));
    } finally {
      setEnviando(false);
    }
  }

  async function responderPaso() {
    const t = respuestaPaso.trim();
    if (!t || !paso || !recorrido) return;
    setEnviando(true);
    const r = await fetch("/api/gasparin/feedback", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tipo: "opinion", texto: t, ruta: rutaActual(), recorrido: recorrido.id, paso: recorrido.paso, pregunta: paso.pregunta }),
    });
    setEnviando(false);
    if (!r.ok) return setErrorMsg("No pude guardar tu respuesta. Intenta de nuevo.");
    const ahora = new Date().toISOString();
    setMensajes((m) => [...m, { rol: "gasparin", texto: paso.pregunta!, en: ahora }, { rol: "usuario", texto: t, en: ahora }, { rol: "gasparin", texto: "Gracias, ya le llegó al equipo.", en: ahora }]);
    setRespuestaPaso("");
  }

  if (!estado) return null;

  if (bienvenida) {
    return (
      <Bienvenida
        nombre={estado.nombre}
        alTerminar={(arrancar) => {
          localStorage.setItem("gasparin-bienvenida", "vista");
          setBienvenida(false);
          setAbierto(true);
          if (arrancar) mostrarPaso("presentacion", 0);
        }}
      />
    );
  }

  const barra = paso && recorrido && (
    <div className="fixed bottom-4 left-[19rem] right-[23rem] z-[75] hidden lg:block">
      <div className="vidrio-oscuro mx-auto max-w-4xl rounded-2xl px-3 py-2 text-white shadow-2xl">
        <Reproductor oscura pasos={pasos} n={recorrido.paso} t={inicios[recorrido.paso] + tPaso} total={total} inicios={inicios}
          reproduciendo={reproduciendo} mudo={mudo} alAlternar={alternar} alIr={irA} alMudo={alternarMudo}
          alCapitulo={(n) => mostrarPaso(recorrido.id, n, 0, true)} />
      </div>
    </div>
  );

  const presentacion = estado.recorridos.presentacion;
  const avancePres = estado.avance.find((a) => a.recorrido === "presentacion");
  const ofrecerInicio = !recorrido && estado.pendiente === "presentacion";
  const retomar = !recorrido && avancePres?.estado === "en_curso";
  const novedad = !recorrido && !ofrecerInicio && !retomar && estado.pendiente ? estado.recorridos[estado.pendiente] : undefined;

  if (!abierto) {
    return (
      <>
        {focoActivo && <Resaltado key={focoActivo.objetivo + focoActivo.ruta} objetivo={focoActivo.objetivo} senal={focoActivo.senal} alCerrar={cerrarFoco} />}
        {barra}
        <button
          id="gasparin"
          onClick={() => setAbierto(true)}
          className="fixed bottom-4 right-4 z-[70] flex items-center gap-2 rounded-full border border-primario/20 bg-white/90 py-1.5 pl-1.5 pr-4 text-sm font-semibold text-primario shadow-[0_8px_24px_-8px_rgb(76_29_149/.5)] backdrop-blur transition-transform hover:-translate-y-0.5"
        >
          <Avatar /> Gasparín
        </button>
      </>
    );
  }

  return (
    <>
      {focoActivo && <Resaltado key={focoActivo.objetivo + focoActivo.ruta} objetivo={focoActivo.objetivo} senal={focoActivo.senal} alCerrar={cerrarFoco} />}
      {barra}
      <aside
        id="gasparin"
        aria-label="Gasparín, tu asistente"
        className="tarjeta fixed inset-x-2 bottom-2 z-[70] flex !bg-[rgb(251_249_254/.97)] h-[78dvh] flex-col overflow-hidden lg:inset-x-auto lg:bottom-3 lg:right-3 lg:top-3 lg:h-auto lg:w-[21rem]"
      >
        <header className="flex items-center gap-3 border-b border-borde/70 px-4 py-3">
          <Avatar grande habla={habla} />
          <div className="min-w-0 flex-1">
            <p className="font-bold leading-tight">Gasparín</p>
            <p className="text-xs text-suave">Te enseño el sistema y le paso tus comentarios al equipo</p>
          </div>
          <button onClick={() => setAbierto(false)} className="rounded-lg p-1.5 text-suave hover:bg-black/5 hover:text-texto" aria-label="Plegar a Gasparín" title="Plegar">
            <Minus className="size-4" />
          </button>
        </header>

        {paso && recorrido && (
          <section className="border-b border-borde/70 bg-primario/[0.06] px-4 py-3" aria-live="polite">
            <div className="mb-1 flex items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-primario">Capítulo {recorrido.paso + 1} de {pasos.length}</p>
              <button onClick={() => terminar("descartado")} className="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs text-suave hover:bg-black/5 hover:text-texto">
                <X className="size-3.5" /> Salir
              </button>
            </div>
            <p className="font-semibold">{paso.titulo}</p>
            <p className="mt-1 max-h-40 overflow-y-auto text-sm leading-relaxed">{paso.texto}</p>
            <div className="mt-3 lg:hidden">
              <Reproductor pasos={pasos} n={recorrido.paso} t={inicios[recorrido.paso] + tPaso} total={total} inicios={inicios}
                reproduciendo={reproduciendo} mudo={mudo} alAlternar={alternar} alIr={irA} alMudo={alternarMudo}
                alCapitulo={(n) => mostrarPaso(recorrido.id, n, 0, true)} />
            </div>
            {recorrido.paso === pasos.length - 1 && recorrido.id === "presentacion" && (
              <Final
                puedeLimpiar={estado.puedeLimpiar}
                respuesta={respuestaPaso}
                pregunta={paso.pregunta}
                alResponder={setRespuestaPaso}
                alExplorar={async () => { if (respuestaPaso.trim()) await responderPaso(); terminar("terminado"); }}
                alLimpiado={() => { terminar("terminado"); router.refresh(); }}
              />
            )}
          </section>
        )}

        <div ref={lista} className="flex-1 space-y-3 overflow-y-auto px-4 py-4" aria-live="polite">
          {(ofrecerInicio || retomar) && (
            <div className="flex gap-2">
              <Avatar />
              <div className="min-w-0 flex-1 rounded-2xl rounded-tl-md bg-white/80 px-3 py-2 text-sm shadow-sm">
                {ofrecerInicio ? (
                  <p>Hola, {estado.nombre}. Soy Gasparín. Te muestro todo el sistema en unos 4 minutos, como un video que puedes pausar o adelantar. ¿Empezamos?</p>
                ) : (
                  <p>Quedaste en el paso {(avancePres?.paso ?? 0) + 1} de la presentación. ¿Seguimos?</p>
                )}
                <div className="mt-2 flex flex-wrap gap-2">
                  <button className="btn px-3 py-1.5 text-sm" onClick={() => mostrarPaso("presentacion", ofrecerInicio ? 0 : avancePres?.paso ?? 0)}>
                    <PlayCircle className="size-4" /> {ofrecerInicio ? "Empezar la presentación" : "Seguir"}
                  </button>
                  {ofrecerInicio && (
                    <button className="btn btn-secundario px-3 py-1.5 text-sm" onClick={() => { setEstado({ ...estado, pendiente: null }); }}>Ahora no</button>
                  )}
                </div>
              </div>
            </div>
          )}
          {novedad && (
            <div className="flex gap-2">
              <Avatar />
              <div className="min-w-0 flex-1 rounded-2xl rounded-tl-md bg-white/80 px-3 py-2 text-sm shadow-sm">
                <p>{estado.nombre}, hay algo nuevo en el sistema: {novedad.nombre.replace(/^Nuevo:\s*/, "")}. ¿Te lo muestro? Son {novedad.pasos.length} pasos.</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button className="btn px-3 py-1.5 text-sm" onClick={() => mostrarPaso(novedad.id, 0)}><PlayCircle className="size-4" /> Mostrarme</button>
                  <button className="btn btn-secundario px-3 py-1.5 text-sm" onClick={() => {
                    fetch("/api/gasparin/recorrido", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ recorrido: novedad.id, paso: 0, estado: "descartado" }) });
                    setEstado({ ...estado, pendiente: null });
                  }}>Ahora no</button>
                </div>
              </div>
            </div>
          )}
          {!ofrecerInicio && !retomar && !recorrido && !novedad && mensajes.length === 0 && (
            <div className="flex gap-2">
              <Avatar />
              <p className="rounded-2xl rounded-tl-md bg-white/80 px-3 py-2 text-sm shadow-sm">
                Pregúntame cómo hacer algo y te llevo a la pantalla. También puedes dejarme un comentario para el equipo.
              </p>
            </div>
          )}
          {mensajes.map((m, i) =>
            m.rol === "usuario" ? (
              <p key={i} className="ml-8 rounded-2xl rounded-tr-md bg-primario px-3 py-2 text-sm text-white">{m.texto}</p>
            ) : (
              <div key={i} className="flex gap-2">
                <Avatar />
                <div className="min-w-0 flex-1">
                  <p className="rounded-2xl rounded-tl-md bg-white/80 px-3 py-2 text-sm shadow-sm">{m.texto}</p>
                  {!!m.acciones?.length && (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {m.acciones.map((a, j) => (
                        <button key={j} className="btn btn-secundario px-2.5 py-1 text-xs" onClick={() => ir(a.valor)}>{a.etiqueta || "Llévame"}</button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ),
          )}
          {enviando && (
            <div className="flex items-center gap-2 text-sm text-suave"><Avatar /><Loader2 className="size-4 animate-spin" /> Pensando…</div>
          )}
        </div>

        <form onSubmit={enviar} className="border-t border-borde/70 px-3 py-3">
          {errorMsg && <p role="alert" className="mb-2 text-sm text-error">{errorMsg}</p>}
          {comentario && (
            <div className="mb-2 flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label="Tipo de comentario">
              {TIPOS.map((t) => (
                <button type="button" key={t.clave} role="radio" aria-checked={comentario === t.clave} onClick={() => setComentario(t.clave)}
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${comentario === t.clave ? "border-primario bg-primario text-white" : "border-borde bg-white/70"}`}>
                  {t.texto}
                </button>
              ))}
              <button type="button" onClick={() => setComentario(null)} className="ml-auto text-xs text-suave hover:text-texto">Cancelar</button>
            </div>
          )}
          <div className="flex items-end gap-2">
            <label htmlFor="gasparin-texto" className="sr-only">{comentario ? "Tu comentario para el equipo" : "Pregúntale a Gasparín"}</label>
            <textarea
              id="gasparin-texto"
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); enviar(); } }}
              rows={1}
              placeholder={comentario ? "Tu comentario sobre esta pantalla" : "Pregúntame algo"}
              className="campo max-h-32 min-h-[2.6rem] flex-1 resize-none text-sm"
            />
            <button type="submit" className="btn px-3" disabled={!texto.trim() || enviando} aria-label="Enviar"><Send className="size-4" /></button>
          </div>
          {!comentario && (
            <div className="mt-2 flex items-center justify-between gap-2 text-xs">
              <button type="button" onClick={() => setComentario("opinion")} className="flex items-center gap-1 font-medium text-primario hover:underline">
                <MessageSquarePlus className="size-3.5" /> Dejar un comentario
              </button>
              {presentacion && !recorrido && !ofrecerInicio && (<>
                <button type="button" onClick={() => mostrarPaso("presentacion", 0)} className="text-suave hover:text-texto hover:underline">Repetir la presentación</button>
                <button type="button" onClick={() => setBienvenida(true)} className="text-suave hover:text-texto hover:underline">Ver la bienvenida</button>
              </>)}
            </div>
          )}
        </form>
      </aside>
    </>
  );
}

const mmss = (x: number) => `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, "0")}`;

// Controles del recorrido, como un video: capítulo anterior, reproducir o pausar, siguiente, línea de tiempo y sonido.
function Reproductor({ pasos, n, t, total, inicios, reproduciendo, mudo, alAlternar, alIr, alMudo, alCapitulo, oscura = false }: {
  pasos: Paso[]; n: number; t: number; total: number; inicios: number[]; reproduciendo: boolean; mudo: boolean;
  alAlternar: () => void; alIr: (s: number) => void; alMudo: () => void; alCapitulo: (n: number) => void; oscura?: boolean;
}) {
  const boton = `grid size-8 shrink-0 place-items-center rounded-full disabled:opacity-30 ${oscura ? "hover:bg-white/15" : "text-primario hover:bg-primario/10"}`;
  return (
    <div className="flex items-center gap-1.5">
      <button className={boton} disabled={n === 0} onClick={() => alCapitulo(n - 1)} aria-label="Capítulo anterior"><SkipBack className="size-4" /></button>
      <button onClick={alAlternar} aria-label={reproduciendo ? "Pausar" : "Reproducir"}
        className={`grid size-9 shrink-0 place-items-center rounded-full ${oscura ? "bg-white text-primario" : "bg-primario text-white"} hover:scale-105`}>
        {reproduciendo ? <Pause className="size-4" /> : <Play className="size-4" />}
      </button>
      <button className={boton} disabled={n === pasos.length - 1} onClick={() => alCapitulo(n + 1)} aria-label="Capítulo siguiente"><SkipForward className="size-4" /></button>
      <div className="mx-1.5 flex min-w-0 flex-1">
        <Linea t={t} duracion={total} oscura={oscura} capitulos={pasos.map((p, i) => ({ inicio: inicios[i], titulo: p.titulo }))} alIr={alIr} />
      </div>
      <span className={`hidden shrink-0 text-xs tabular-nums sm:inline ${oscura ? "text-white/70" : "text-suave"}`}>{mmss(t)} / {mmss(total)}</span>
      <button className={boton} onClick={alMudo} aria-label={mudo ? "Activar la voz de Gasparín" : "Silenciar a Gasparín"}>
        {mudo ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
      </button>
    </div>
  );
}

// Cierre del recorrido: seguir con los datos de prueba o borrarlos (solo socios) y empezar con proyectos reales.
function Final({ puedeLimpiar, pregunta, respuesta, alResponder, alExplorar, alLimpiado }: {
  puedeLimpiar: boolean; pregunta?: string; respuesta: string; alResponder: (t: string) => void; alExplorar: () => void; alLimpiado: () => void;
}) {
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function limpiar() {
    if (!confirm("Se borran para todos los clientes, proveedores y proyectos marcados como prueba, con sus costos, órdenes, facturas, anticipos, horas y tareas. No se puede deshacer. ¿Borrar los datos de prueba?")) return;
    setOcupado(true);
    setError(null);
    const r = await fetch("/api/sistema/limpiar-prueba", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ confirmar: true }) });
    setOcupado(false);
    if (!r.ok) return setError(((await r.json().catch(() => ({}))) as { error?: string }).error ?? "No pude borrar los datos de prueba. Intenta de nuevo.");
    alLimpiado();
  }
  return (
    <div className="mt-3 flex flex-col gap-3">
      {pregunta && (
        <label className="text-sm font-medium">{pregunta}
          <textarea value={respuesta} onChange={(e) => alResponder(e.target.value)} rows={2} className="campo mt-1 w-full text-sm font-normal" placeholder="Opcional: le llega al equipo" />
        </label>
      )}
      <div className="flex flex-wrap gap-2">
        <button className="btn px-3 py-1.5 text-sm" onClick={alExplorar}>Seguir explorando</button>
        {puedeLimpiar && (
          <button className="btn btn-secundario px-3 py-1.5 text-sm" disabled={ocupado} onClick={limpiar}>
            {ocupado ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />} Empezar con datos reales
          </button>
        )}
      </div>
      {!puedeLimpiar && <p className="text-xs text-suave">Borrar los datos de prueba y empezar con proyectos reales lo decide un socio.</p>}
      {error && <p role="alert" className="text-xs text-error">{error}</p>}
    </div>
  );
}
