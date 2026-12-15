"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Camera, CheckCircle2, FileText, Loader2, Paperclip, RefreshCw, Send, Sparkles, Upload } from "lucide-react";
import { enviar } from "@/lib/cliente";
import { hoyBogota } from "@/lib/formato";

type Lectura = { proveedor: string | null; nit: string | null; fecha: string | null; documento: string | null; valor: number | null; concepto: string | null; categoria_id: number | null };

const VACIO = { proveedor: "", nit: "", fecha: "", documento: "", valor: "", concepto: "", categoria_id: "" };
const MAX_MB = 15;

// Soporte (foto o PDF) → la IA prellena → la persona revisa y envía.
// En el celular ocupa una columna; en el computador, soporte a la izquierda y datos a la derecha.
export default function Legalizar({ proyectos, categorias, sinDocumento, escritorio, anticipos = [], aprobadores = [] }: {
  proyectos: { id: string; nombre: string }[]; categorias: { id: number; nombre: string }[]; sinDocumento: boolean; escritorio?: boolean;
  anticipos?: { id: string; nombre: string; proyecto_id: string | null; cargo?: "cliente" | "agencia" | null }[];
  aprobadores?: { id: string; nombre: string }[];
}) {
  const router = useRouter();
  const camara = useRef<HTMLInputElement>(null);
  const adjunto = useRef<HTMLInputElement>(null);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [vista, setVista] = useState<string | null>(null);
  const [datos, setDatos] = useState(VACIO);
  const [lectura, setLectura] = useState<Lectura | null>(null);
  const [proyecto, setProyecto] = useState(proyectos.length === 1 ? proyectos[0].id : "");
  const [origen, setOrigen] = useState("viatico");
  const [anticipo, setAnticipo] = useState(anticipos.length === 1 ? anticipos[0].id : "");
  const [cargo, setCargo] = useState<"" | "cliente" | "agencia">("");
  const [tarjeta, setTarjeta] = useState({ titular: "", autorizado_por: "" });
  const [leyendo, setLeyendo] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [encima, setEncima] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);

  async function elegir(f: File | undefined) {
    if (!f) return;
    if (!(f.type.startsWith("image/") || f.type === "application/pdf")) return setAviso({ tipo: "error", texto: "El soporte debe ser una foto o un PDF." });
    if (f.size > MAX_MB * 1024 * 1024) return setAviso({ tipo: "error", texto: `El soporte pesa más de ${MAX_MB} MB. Toma la foto de nuevo o comprime el PDF.` });
    setArchivo(f);
    setVista(f.type.startsWith("image/") ? URL.createObjectURL(f) : null);
    setAviso(null);
    setLectura(null);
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
      setAviso({ tipo: "error", texto: "No pudimos leer el soporte. Llena los datos a mano y envíalo igual." });
    } finally {
      setLeyendo(false);
    }
  }

  function limpiar() {
    setArchivo(null);
    setVista(null);
    setDatos(VACIO);
    setLectura(null);
    if (camara.current) camara.current.value = "";
    if (adjunto.current) adjunto.current.value = "";
  }

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (!archivo) return setAviso({ tipo: "error", texto: "Adjunta el soporte del gasto." });
    setEnviando(true);
    setAviso(null);
    const fd = new FormData();
    fd.set("soporte", archivo);
    fd.set("origen", origen);
    fd.set("proyecto_id", proyecto);
    if (anticipo && origen !== "tarjeta") fd.set("anticipo_id", anticipo);
    const cargoFinal = cargo || (origen !== "tarjeta" ? anticipos.find((a) => a.id === anticipo)?.cargo : null) || "";
    if (cargoFinal) fd.set("cargo", cargoFinal);
    if (origen === "tarjeta") { fd.set("tarjeta_titular", tarjeta.titular); fd.set("autorizado_por", tarjeta.autorizado_por); }
    for (const [k, v] of Object.entries(datos)) fd.set(k, v);
    if (lectura) fd.set("lectura_ia", JSON.stringify(lectura));
    try {
      await enviar("/api/costos", "POST", fd);
      limpiar();
      setAviso({ tipo: "ok", texto: "Legalización enviada. Contabilidad la revisa y aquí abajo verás el resultado." });
      router.refresh();
    } catch (er) {
      setAviso({ tipo: "error", texto: (er as Error).message });
    } finally {
      setEnviando(false);
    }
  }

  const campo = (k: keyof typeof VACIO) => ({ value: datos[k], onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setDatos({ ...datos, [k]: e.target.value }) });

  if (!proyectos.length) return <p className="tarjeta p-6 text-center text-sm text-suave">No hay proyectos en producción para legalizar gastos.</p>;

  const avisoVista = aviso && (
    <p className={`flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm ${aviso.tipo === "ok" ? "bg-verde/15 text-acento" : "bg-error/10 text-error"}`}>
      {aviso.tipo === "ok" && <CheckCircle2 className="size-4 shrink-0" />}{aviso.texto}
    </p>
  );

  const soporte = (
    <section className="tarjeta flex flex-col gap-4 p-5">
      {escritorio && <h2 className="font-bold">Soporte</h2>}
      <input ref={camara} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => elegir(e.target.files?.[0])} />
      <input ref={adjunto} type="file" accept="image/*,application/pdf" className="hidden" onChange={(e) => elegir(e.target.files?.[0])} />
      {!archivo ? (
        <div
          onDragOver={(e) => { e.preventDefault(); setEncima(true); }}
          onDragLeave={() => setEncima(false)}
          onDrop={(e) => { e.preventDefault(); setEncima(false); elegir(e.dataTransfer.files?.[0]); }}
          className={`flex flex-col items-center gap-4 rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors ${encima ? "border-primario bg-primario/5" : "border-borde"}`}
        >
          <span className="grid size-12 place-items-center rounded-2xl bg-primario/10 text-primario"><Upload className="size-6" /></span>
          <div>
            <p className="font-semibold">Factura, recibo o tiquete</p>
            <p className="mt-1 text-sm text-suave">{escritorio ? <><span className="md:hidden">Toma la foto o adjunta el archivo.</span><span className="hidden md:inline">Arrastra el archivo aquí o adjúntalo. Foto o PDF, hasta 15 MB.</span></> : "Toma la foto o adjunta el archivo."}</p>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            <button type="button" className={`btn ${escritorio ? "md:hidden" : ""}`} onClick={() => camara.current?.click()}><Camera className="ico" /> Tomar foto</button>
            <button type="button" className={`btn btn-secundario ${escritorio ? "md:hidden" : ""}`} onClick={() => adjunto.current?.click()}><Paperclip className="ico" /> Adjuntar archivo</button>
            {escritorio && <button type="button" className="btn hidden md:inline-flex" onClick={() => adjunto.current?.click()}><Paperclip className="ico" /> Adjuntar archivo</button>}
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-borde">
          {vista ? <img src={vista} alt="Soporte" className={`w-full bg-fondo object-contain ${escritorio ? "max-h-[28rem]" : "max-h-64"}`} /> : (
            <div className="flex items-center gap-3 bg-fondo p-4">
              <span className="grid size-10 place-items-center rounded-lg bg-primario/10 text-primario"><FileText className="size-5" /></span>
              <div className="min-w-0"><p className="truncate font-medium">{archivo.name}</p><p className="text-xs text-suave">PDF · {(archivo.size / 1024 / 1024).toFixed(1)} MB</p></div>
            </div>
          )}
          <div className="flex items-center justify-between gap-2 border-t border-borde px-3 py-2">
            <p className="truncate text-xs text-suave">{archivo.name}</p>
            <button type="button" className="btn btn-secundario shrink-0 px-3 py-1.5 text-xs" onClick={limpiar}><RefreshCw className="ico" /> Cambiar</button>
          </div>
        </div>
      )}
      {leyendo && <p className="flex items-center gap-2 rounded-lg bg-primario/5 px-3 py-2.5 text-sm text-primario"><Loader2 className="size-4 animate-spin" /> Leyendo el soporte…</p>}
      {!escritorio && avisoVista}
    </section>
  );

  const formulario = archivo && !leyendo ? (
    <form onSubmit={guardar} className="tarjeta flex flex-col gap-4 p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-bold">Datos del gasto</h2>
        {lectura && <span className="flex items-center gap-1 text-xs text-suave"><Sparkles className="size-3.5 text-primario" /> La IA leyó estos datos; revísalos</span>}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="etiqueta-campo sm:col-span-2">Proyecto
          <select className="campo" value={proyecto} onChange={(e) => setProyecto(e.target.value)} required>
            <option value="" disabled>Elige el proyecto</option>
            {proyectos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
          </select>
        </label>
        <label className="etiqueta-campo">Tipo de gasto
          <select className="campo" value={origen} onChange={(e) => setOrigen(e.target.value)}>
            <option value="viatico">Viático</option>
            <option value="caja_menor">Caja menor</option>
            <option value="tarjeta">Tarjeta corporativa</option>
          </select>
        </label>
        {origen !== "tarjeta" && anticipos.length > 0 && (
          <label className="etiqueta-campo sm:col-span-2">Se descuenta de
            <select className="campo" value={anticipo} onChange={(e) => setAnticipo(e.target.value)}>
              <option value="">{origen === "viatico" ? "Lo pagué yo: me lo reembolsan" : "Ningún anticipo"}</option>
              {anticipos.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
            </select>
          </label>
        )}
        <label className="etiqueta-campo">A cargo de
          <select className="campo" value={cargo || (origen !== "tarjeta" ? anticipos.find((a) => a.id === anticipo)?.cargo ?? "" : "")} onChange={(e) => setCargo(e.target.value as "" | "cliente" | "agencia")} required>
            <option value="" disabled>Elige</option>
            <option value="cliente">Cliente: se le factura</option>
            <option value="agencia">Agencia: lo asume Gaspar</option>
          </select>
        </label>
        {origen === "tarjeta" && (
          <>
            <label className="etiqueta-campo">Tarjeta de
              <input className="campo" value={tarjeta.titular} onChange={(e) => setTarjeta({ ...tarjeta, titular: e.target.value })} list="titulares-tarjeta" placeholder="Nombre del titular" required />
              <datalist id="titulares-tarjeta">{aprobadores.map((a) => <option key={a.id} value={a.nombre} />)}</datalist>
            </label>
            <label className="etiqueta-campo">Autorizó la compra
              <select className="campo" value={tarjeta.autorizado_por} onChange={(e) => setTarjeta({ ...tarjeta, autorizado_por: e.target.value })} required>
                <option value="" disabled>Elige quién autorizó</option>
                {aprobadores.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
              </select>
            </label>
          </>
        )}
        <label className="etiqueta-campo">Valor total<input className="campo" type="number" inputMode="numeric" min="1" required {...campo("valor")} /></label>
        <label className="etiqueta-campo sm:col-span-2">Concepto<input className="campo" required {...campo("concepto")} placeholder="Ej. almuerzo del equipo de montaje" /></label>
        <label className="etiqueta-campo sm:col-span-2">Categoría
          <select className="campo" {...campo("categoria_id")}>
            <option value="">Sin categoría</option>
            {categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </select>
        </label>
        <label className="etiqueta-campo">Proveedor<input className="campo" {...campo("proveedor")} /></label>
        <label className="etiqueta-campo">NIT<input className="campo" {...campo("nit")} /></label>
        <label className="etiqueta-campo">Fecha<input className="campo" type="date" required {...campo("fecha")} /></label>
        <label className="etiqueta-campo">N.º del soporte<input className="campo" {...campo("documento")} /></label>
      </div>
      <button className="btn w-full justify-center py-3" disabled={enviando}><Send className="ico" /> {enviando ? "Enviando…" : "Enviar legalización"}</button>
      {escritorio && avisoVista}
    </form>
  ) : escritorio ? (
    <section className="tarjeta hidden flex-col items-center justify-center gap-2 p-10 text-center lg:flex">
      {leyendo ? <Loader2 className="size-6 animate-spin text-primario" /> : <Sparkles className="size-6 text-primario" />}
      <p className="font-semibold">{leyendo ? "Leyendo el soporte" : "Datos del gasto"}</p>
      <p className="max-w-xs text-sm text-suave">{leyendo ? "En unos segundos verás los datos para revisarlos." : "Adjunta el soporte y la IA llena proveedor, NIT, fecha, valor y categoría."}</p>
      {avisoVista}
    </section>
  ) : null;

  return (
    <div className="flex flex-col gap-4">
      {sinDocumento && <p className="rounded-lg bg-alerta/10 px-3 py-2.5 text-sm text-alerta">Tu cédula no está registrada. Pídele al administrador que la agregue para que contabilidad pueda cruzar tus gastos.</p>}
      <div className={escritorio ? "grid items-start gap-6 lg:grid-cols-2" : "flex flex-col gap-4"}>
        {soporte}
        {formulario}
      </div>
    </div>
  );
}
