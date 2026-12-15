"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Camera, CheckCircle2, Loader2, RefreshCw, Send, Sparkles } from "lucide-react";
import { enviar } from "@/lib/cliente";
import { hoyBogota } from "@/lib/formato";

type Lectura = { proveedor: string | null; nit: string | null; fecha: string | null; documento: string | null; valor: number | null; concepto: string | null; categoria_id: number | null };

const VACIO = { proveedor: "", nit: "", fecha: "", documento: "", valor: "", concepto: "", categoria_id: "" };

// Foto del soporte → la IA prellena → la persona revisa y envía.
export default function Legalizar({ proyectos, categorias, sinDocumento }: {
  proyectos: { id: string; nombre: string }[]; categorias: { id: number; nombre: string }[]; sinDocumento: boolean;
}) {
  const router = useRouter();
  const camara = useRef<HTMLInputElement>(null);
  const [foto, setFoto] = useState<File | null>(null);
  const [vista, setVista] = useState<string | null>(null);
  const [datos, setDatos] = useState(VACIO);
  const [lectura, setLectura] = useState<Lectura | null>(null);
  const [proyecto, setProyecto] = useState(proyectos.length === 1 ? proyectos[0].id : "");
  const [origen, setOrigen] = useState("viatico");
  const [leyendo, setLeyendo] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);

  async function tomarFoto(f: File | undefined) {
    if (!f) return;
    setFoto(f);
    setVista(URL.createObjectURL(f));
    setAviso(null);
    setLeyendo(true);
    try {
      const fd = new FormData();
      fd.set("soporte", f);
      const l = await enviar<Lectura>("/api/costos/leer", "POST", fd);
      setLectura(l);
      setDatos({
        proveedor: l.proveedor ?? "", nit: l.nit ?? "", fecha: l.fecha ?? hoyBogota(), documento: l.documento ?? "",
        valor: l.valor ? String(l.valor) : "", concepto: l.concepto ?? "", categoria_id: l.categoria_id ? String(l.categoria_id) : "",
      });
    } catch {
      setDatos({ ...VACIO, fecha: hoyBogota() });
      setAviso({ tipo: "error", texto: "No pudimos leer el soporte. Llena los datos a mano." });
    } finally {
      setLeyendo(false);
    }
  }

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (!foto) return setAviso({ tipo: "error", texto: "Toma la foto del soporte." });
    setEnviando(true);
    setAviso(null);
    const fd = new FormData();
    fd.set("soporte", foto);
    fd.set("origen", origen);
    fd.set("proyecto_id", proyecto);
    for (const [k, v] of Object.entries(datos)) fd.set(k, v);
    if (lectura) fd.set("lectura_ia", JSON.stringify(lectura));
    try {
      await enviar("/api/costos", "POST", fd);
      setFoto(null);
      setVista(null);
      setDatos(VACIO);
      setLectura(null);
      if (camara.current) camara.current.value = "";
      setAviso({ tipo: "ok", texto: "Listo. Tu legalización quedó enviada para revisión." });
      router.refresh();
    } catch (er) {
      setAviso({ tipo: "error", texto: (er as Error).message });
    } finally {
      setEnviando(false);
    }
  }

  const campo = (k: keyof typeof VACIO) => ({ value: datos[k], onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setDatos({ ...datos, [k]: e.target.value }) });

  if (!proyectos.length) return <p className="tarjeta p-5 text-center text-sm text-suave">No hay proyectos en producción para legalizar gastos.</p>;

  return (
    <form onSubmit={guardar} className="tarjeta flex flex-col gap-4 p-5">
      <div>
        <h1 className="titulo text-xl">Legalizar un gasto</h1>
        <p className="text-sm text-suave">Toma la foto de la factura o el recibo. La IA llena los datos y tú los revisas.</p>
      </div>
      {sinDocumento && <p className="text-xs text-suave">Tu cédula no está registrada; pídele al administrador que la agregue para que contabilidad pueda cruzar tus gastos.</p>}

      <input ref={camara} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => tomarFoto(e.target.files?.[0])} />
      {!foto ? (
        <button type="button" className="flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-primario/40 bg-primario/5 px-6 py-10 text-primario transition-colors active:bg-primario/10" onClick={() => camara.current?.click()}>
          <span className="grid size-16 place-items-center rounded-full bg-primario text-white shadow-lg shadow-primario/30"><Camera className="size-7" /></span>
          <span className="text-base font-bold">Tomar foto del soporte</span>
        </button>
      ) : (
        <div className="relative overflow-hidden rounded-xl bg-oscuro/5">
          {vista && <img src={vista} alt="Soporte" className="max-h-64 w-full object-contain" />}
          <button type="button" className="btn btn-secundario absolute right-2 bottom-2 px-3 py-1.5 text-xs shadow" onClick={() => camara.current?.click()}><RefreshCw className="ico" /> Otra foto</button>
        </div>
      )}
      {leyendo && <p className="flex items-center gap-2 rounded-lg bg-primario/5 px-3 py-2.5 text-sm text-primario"><Loader2 className="size-4 animate-spin" /> Leyendo el soporte…</p>}
      {lectura && !leyendo && <p className="flex items-center gap-2 text-xs text-suave"><Sparkles className="size-3.5 text-primario" /> Datos leídos por la IA. Revísalos antes de enviar.</p>}

      {foto && !leyendo && (
        <>
          <label className="flex flex-col gap-1 text-sm font-medium">Proyecto
            <select className="campo" value={proyecto} onChange={(e) => setProyecto(e.target.value)} required>
              <option value="" disabled>Elige el proyecto</option>
              {proyectos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium">Tipo de gasto
            <select className="campo" value={origen} onChange={(e) => setOrigen(e.target.value)}>
              <option value="viatico">Viático</option>
              <option value="caja_menor">Caja menor</option>
              <option value="tarjeta">Tarjeta corporativa</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium">Valor total<input className="campo" type="number" inputMode="numeric" min="1" required {...campo("valor")} /></label>
          <label className="flex flex-col gap-1 text-sm font-medium">Concepto<input className="campo" required {...campo("concepto")} placeholder="Ej. Almuerzo equipo de montaje" /></label>
          <label className="flex flex-col gap-1 text-sm font-medium">Categoría
            <select className="campo" {...campo("categoria_id")}>
              <option value="">Sin categoría</option>
              {categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1 text-sm font-medium">Proveedor<input className="campo" {...campo("proveedor")} /></label>
            <label className="flex flex-col gap-1 text-sm font-medium">NIT<input className="campo" {...campo("nit")} /></label>
            <label className="flex flex-col gap-1 text-sm font-medium">Fecha<input className="campo" type="date" required {...campo("fecha")} /></label>
            <label className="flex flex-col gap-1 text-sm font-medium">N.º de soporte<input className="campo" {...campo("documento")} /></label>
          </div>
          <button className="btn w-full justify-center py-3 text-base" disabled={enviando}><Send className="ico" /> {enviando ? "Enviando…" : "Enviar legalización"}</button>
        </>
      )}
      {aviso && <p className={`flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm ${aviso.tipo === "ok" ? "bg-verde/15 text-acento" : "bg-error/10 text-error"}`}>{aviso.tipo === "ok" && <CheckCircle2 className="size-4" />}{aviso.texto}</p>}
    </form>
  );
}
