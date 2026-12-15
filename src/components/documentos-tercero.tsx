"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { FileText, Loader2, Upload } from "lucide-react";
import { enviar } from "@/lib/cliente";
import { fecha } from "@/lib/formato";

export type Documento = { id: string; tipo: string; nombre: string; archivo_path: string; vence: string | null; creado_en: string };

// Documentos de un proveedor o cliente, con fecha de vencimiento cuando aplica.
export default function DocumentosTercero({ url, documentos, tipos, hoy, puedeVer, puedeSubir }: {
  url: string; documentos: Documento[]; tipos: Record<string, string>; hoy: string; puedeVer: boolean; puedeSubir: boolean;
}) {
  const router = useRouter();
  const [tipo, setTipo] = useState("camara_comercio");
  const [vence, setVence] = useState("");
  const [archivo, setArchivo] = useState<File | null>(null);
  const [subiendo, setSubiendo] = useState(false);
  const [aviso, setAviso] = useState("");

  async function subir(e: React.FormEvent) {
    e.preventDefault();
    if (!archivo) return setAviso("Elige el archivo.");
    setSubiendo(true);
    setAviso("");
    try {
      const fd = new FormData();
      fd.set("archivo", archivo);
      fd.set("tipo", tipo);
      fd.set("vence", vence);
      await enviar(url, "POST", fd);
      setArchivo(null);
      setVence("");
      (e.target as HTMLFormElement).reset();
      router.refresh();
    } catch (err) {
      setAviso((err as Error).message);
    } finally {
      setSubiendo(false);
    }
  }

  const estado = (d: Documento) => {
    if (!d.vence) return null;
    const dias = Math.round((new Date(d.vence).getTime() - new Date(hoy).getTime()) / 86_400_000);
    if (dias < 0) return <span className="etiqueta">Vencido</span>;
    if (dias <= 30) return <span className="etiqueta">Vence en {dias} días</span>;
    return <span className="etiqueta etiqueta-verde">Vigente</span>;
  };

  return (
    <div className="flex flex-col">
      {documentos.length === 0 ? (
        <p className="px-5 py-6 text-sm text-suave">Aún no hay documentos.</p>
      ) : (
        <ul className="divide-y divide-borde">
          {documentos.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
              <FileText className="size-4 text-suave" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{tipos[d.tipo] ?? d.tipo}</p>
                <p className="truncate text-xs text-suave">{d.nombre} · {fecha(d.creado_en)}{d.vence ? ` · vence ${fecha(d.vence)}` : ""}</p>
              </div>
              {estado(d)}
              {puedeVer && <a className="btn-secundario btn no-underline" href={`/api/archivo?bucket=terceros&ruta=${encodeURIComponent(d.archivo_path)}`} target="_blank" rel="noreferrer">Abrir</a>}
            </li>
          ))}
        </ul>
      )}
      {puedeSubir && (
        <form onSubmit={subir} className="grid gap-3 border-t border-borde px-5 py-4 sm:grid-cols-2 sm:items-end">
          <label className="etiqueta-campo">
            Documento
            <select className="campo" value={tipo} onChange={(e) => setTipo(e.target.value)}>
              {Object.entries(tipos).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
            </select>
          </label>
          <label className="etiqueta-campo">
            Archivo
            <input type="file" accept="application/pdf,image/*" className="campo min-w-0" onChange={(e) => setArchivo(e.target.files?.[0] ?? null)} />
          </label>
          <label className="etiqueta-campo">
            Vence
            <input type="date" className="campo" value={vence} onChange={(e) => setVence(e.target.value)} />
          </label>
          <button className="btn justify-center" disabled={subiendo}>{subiendo ? <Loader2 className="ico animate-spin" /> : <Upload className="ico" />} Subir</button>
          {aviso && <p role="alert" className="text-sm text-error sm:col-span-2">{aviso}</p>}
        </form>
      )}
    </div>
  );
}
