"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { FileBarChart, KeyRound, Loader2, Plus, Save, Trash2, Upload } from "lucide-react";
import { enviar } from "@/lib/cliente";
import { cumplimiento, SUGERIDOS } from "@/lib/resultados";
import { Seccion } from "@/components/ui";

type Ind = { id?: string; clave: string; nombre: string; valor: string; meta: string; unidad: string; fuente?: string };
const fmt = (n: number | null) => (n === null || n === undefined ? "" : n.toLocaleString("es-CO", { maximumFractionDigits: 2 }));
const FUENTES: Record<string, string> = { manual: "A mano", csv: "CSV", api: "API" };

export default function Resultados({ id, inicial, edita, token, urlApi }: {
  id: string; inicial: { id: string; nombre: string; valor: number; meta: number | null; unidad: string | null; fuente: string }[];
  edita: boolean; token: string | null; urlApi: string;
}) {
  const router = useRouter();
  const [filas, setFilas] = useState<Ind[]>(inicial.map((x) => ({ id: x.id, clave: x.id, nombre: x.nombre, valor: fmt(x.valor), meta: fmt(x.meta), unidad: x.unidad ?? "", fuente: x.fuente })));
  const [sucio, setSucio] = useState(false);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);
  const [llave, setLlave] = useState(token);
  const [csvNombre, setCsvNombre] = useState("Leads");

  const poner = (clave: string, c: Partial<Ind>) => { setFilas((fs) => fs.map((f) => (f.clave === clave ? { ...f, ...c } : f))); setSucio(true); };
  const agregar = (nombre = "") => { setFilas((fs) => [...fs, { clave: crypto.randomUUID(), nombre, valor: "", meta: "", unidad: "" }]); setSucio(true); };
  const n = (s: string) => (s.trim() === "" ? null : Number(s.replace(/\./g, "").replace(",", ".")));

  async function correr(clave: string, fn: () => Promise<string | void>) {
    setOcupado(clave);
    setAviso(null);
    try {
      const m = await fn();
      if (m) setAviso({ ok: true, texto: m });
      router.refresh();
    } catch (e) {
      setAviso({ ok: false, texto: (e as Error).message });
    } finally {
      setOcupado(null);
    }
  }

  const faltan = SUGERIDOS.filter((s) => !filas.some((f) => f.nombre.toLocaleLowerCase("es") === s.toLocaleLowerCase("es")));

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
      <Seccion titulo="Resultados del evento" detalle="Lo que el cliente va a ver en el informe: cada indicador con su meta."
        acciones={<a href={`/informe/${id}`} target="_blank" className="btn btn-secundario no-underline"><FileBarChart className="ico" /> Informe del proyecto</a>} sinRelleno>
        <div className="overflow-x-auto">
          <table className="tabla min-w-[40rem]">
            <thead><tr><th>Indicador</th><th className="num">Resultado</th><th className="num">Meta</th><th className="num">Cumplimiento</th><th>Fuente</th>{edita && <th><span className="sr-only">Quitar</span></th>}</tr></thead>
            <tbody>
              {filas.length === 0 && <tr><td colSpan={6} className="text-sm text-suave">Aún no hay indicadores. Agrega los que se acordaron con el cliente.</td></tr>}
              {filas.map((f) => {
                const c = cumplimiento(n(f.valor) ?? 0, n(f.meta));
                return (
                  <tr key={f.clave}>
                    <td>{edita ? <input aria-label="Indicador" className="celda w-full min-w-40" value={f.nombre} onChange={(e) => poner(f.clave, { nombre: e.target.value })} /> : f.nombre}</td>
                    <td className="num">{edita ? <input aria-label={`Resultado de ${f.nombre}`} className="celda num w-28" inputMode="decimal" value={f.valor} onChange={(e) => poner(f.clave, { valor: e.target.value })} /> : f.valor}</td>
                    <td className="num">{edita ? <input aria-label={`Meta de ${f.nombre}`} className="celda num w-28" inputMode="decimal" placeholder="—" value={f.meta} onChange={(e) => poner(f.clave, { meta: e.target.value })} /> : f.meta || "—"}</td>
                    <td className="num">{c === null ? "—" : <span className={c >= 1 ? "font-semibold text-acento" : c < 0.8 ? "font-semibold text-error" : ""}>{Math.round(c * 100)} %</span>}</td>
                    <td className="text-xs text-suave">{f.fuente ? FUENTES[f.fuente] : "Nuevo"}</td>
                    {edita && <td><button type="button" aria-label={`Quitar ${f.nombre || "indicador"}`} className="rounded-lg p-1.5 text-suave hover:bg-superficie-2 hover:text-error" onClick={() => { setFilas((fs) => fs.filter((x) => x.clave !== f.clave)); setSucio(true); }}><Trash2 className="size-4" /></button></td>}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {edita && (
          <div className="flex flex-wrap items-center gap-2 border-t border-borde px-5 py-3">
            <button type="button" className="btn btn-secundario" onClick={() => agregar()}><Plus className="ico" /> Indicador</button>
            {faltan.slice(0, 4).map((s) => <button key={s} type="button" className="rounded-full border border-borde px-3 py-1 text-xs font-medium text-suave hover:border-primario hover:text-primario" onClick={() => agregar(s)}>+ {s}</button>)}
            <span className="flex-1" />
            <button className="btn" disabled={!sucio || !!ocupado} onClick={() => correr("guardar", async () => {
              await enviar(`/api/proyectos/${id}/resultados`, "PUT", { indicadores: filas.map((f) => ({ id: f.id, nombre: f.nombre, valor: f.valor, meta: f.meta, unidad: f.unidad })) });
              setSucio(false);
              return "Resultados guardados.";
            })}>{ocupado === "guardar" ? <Loader2 className="ico animate-spin" /> : <Save className="ico" />} Guardar</button>
          </div>
        )}
        {aviso && <p role="status" className={`border-t border-borde px-5 py-3 text-sm ${aviso.ok ? "text-acento" : "text-error"}`}>{aviso.texto}</p>}
      </Seccion>

      {edita && (
        <div className="flex flex-col gap-6">
          <Seccion titulo="Cargar un CSV" detalle="Una tabla con columnas Indicador, Valor y Meta, o la lista de leads o visitas: contamos las filas y no guardamos los datos personales.">
            <form className="flex flex-col gap-3" onSubmit={(e) => {
              e.preventDefault();
              const input = (e.currentTarget.elements.namedItem("archivo") as HTMLInputElement);
              const archivo = input.files?.[0];
              if (!archivo) return setAviso({ ok: false, texto: "Elige el archivo CSV." });
              const fd = new FormData();
              fd.set("archivo", archivo);
              fd.set("nombre", csvNombre);
              correr("csv", async () => { const r = await enviar<{ mensaje: string }>(`/api/proyectos/${id}/resultados/csv`, "POST", fd); input.value = ""; return r.mensaje; });
            }}>
              <label className="etiqueta-campo">Archivo<input name="archivo" type="file" accept=".csv,text/csv" className="campo min-w-0" /></label>
              <label className="etiqueta-campo">Si es una lista, cuenta como<input className="campo" value={csvNombre} onChange={(e) => setCsvNombre(e.target.value)} list="sugeridos-indicador" /></label>
              <datalist id="sugeridos-indicador">{SUGERIDOS.map((s) => <option key={s} value={s} />)}</datalist>
              <button className="btn justify-center" disabled={!!ocupado}>{ocupado === "csv" ? <Loader2 className="ico animate-spin" /> : <Upload className="ico" />} Cargar</button>
            </form>
          </Seccion>
          <Seccion titulo="Conexión por API" detalle="Para que el asesor virtual, el lector de QR o el formulario del stand reporten en vivo.">
            {llave ? (
              <div className="flex flex-col gap-2 text-xs">
                <p className="text-suave">Envía un POST a</p>
                <code className="break-all rounded-lg bg-superficie-2 p-2">{urlApi}</code>
                <p className="text-suave">con el encabezado</p>
                <code className="break-all rounded-lg bg-superficie-2 p-2">Authorization: Bearer {llave}</code>
                <p className="text-suave">y el cuerpo</p>
                <code className="whitespace-pre-wrap rounded-lg bg-superficie-2 p-2">{`{"indicadores":[{"nombre":"Leads","valor":1,"modo":"sumar"}]}`}</code>
              </div>
            ) : <p className="text-sm text-suave">Genera una llave para este proyecto y compártela con quien conecte el sistema.</p>}
            <button className="btn btn-secundario mt-3" disabled={!!ocupado} onClick={() => (!llave || window.confirm("¿Cambiar la llave? La actual deja de funcionar.")) && correr("llave", async () => {
              const r = await enviar<{ token: string }>(`/api/proyectos/${id}/resultados/llave`, "POST");
              setLlave(r.token);
              return "Llave generada.";
            })}><KeyRound className="ico" /> {llave ? "Cambiar llave" : "Generar llave"}</button>
          </Seccion>
        </div>
      )}
    </div>
  );
}
