"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Copy, Loader2, Send } from "lucide-react";
import { enviar } from "@/lib/cliente";
import { fecha } from "@/lib/formato";
import { Seccion } from "@/components/ui";

export type DatosEncuesta = {
  nombre: string | null; correo: string | null; enviada_en: string | null; respondida_en: string | null;
  nota: number | null; calidad: number | null; servicio: number | null; comentario: string | null; enlace: string;
} | null;

// Encuesta de satisfacción del proyecto cerrado: destinatario, envío y respuesta.
export default function EncuestaProyecto({ id, encuesta, puede }: { id: string; encuesta: DatosEncuesta; puede: boolean }) {
  const router = useRouter();
  const [nombre, setNombre] = useState(encuesta?.nombre ?? "");
  const [correo, setCorreo] = useState(encuesta?.correo ?? "");
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);

  async function mandar(enviarYa: boolean) {
    setOcupado(true);
    setAviso(null);
    try {
      await enviar(`/api/proyectos/${id}/encuesta`, "POST", { nombre, correo, enviar: enviarYa });
      setAviso({ ok: true, texto: enviarYa ? `Encuesta enviada a ${correo}.` : "Destinatario guardado." });
      router.refresh();
    } catch (e) {
      setAviso({ ok: false, texto: (e as Error).message });
    } finally {
      setOcupado(false);
    }
  }

  if (encuesta?.respondida_en) {
    const tipo = encuesta.nota! >= 9 ? "Promotor" : encuesta.nota! >= 7 ? "Neutral" : "Detractor";
    return (
      <Seccion titulo="Satisfacción del cliente" detalle={`${encuesta.nombre ?? "El cliente"} respondió el ${fecha(encuesta.respondida_en)}`}>
        <div className="flex flex-wrap items-end gap-6">
          <div><p className="text-xs text-suave">Recomendaría a Gaspar</p><p className="cifra text-3xl">{encuesta.nota}<span className="text-base text-suave">/10</span></p><span className={`etiqueta ${tipo === "Promotor" ? "etiqueta-verde" : tipo === "Neutral" ? "etiqueta-gris" : ""}`}>{tipo}</span></div>
          {encuesta.calidad && <div><p className="text-xs text-suave">Producción</p><p className="cifra text-xl">{encuesta.calidad}/5</p></div>}
          {encuesta.servicio && <div><p className="text-xs text-suave">Atención</p><p className="cifra text-xl">{encuesta.servicio}/5</p></div>}
        </div>
        {encuesta.comentario && <blockquote className="mt-4 border-t border-borde pt-4 text-sm italic">“{encuesta.comentario}”</blockquote>}
      </Seccion>
    );
  }

  return (
    <Seccion titulo="Encuesta de satisfacción" detalle={encuesta?.enviada_en ? `Enviada el ${fecha(encuesta.enviada_en)}. Aún sin respuesta.` : "Tres preguntas para el cliente: recomendación (NPS), producción y atención."}>
      {puede ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="etiqueta-campo">Contacto<input className="campo" value={nombre} onChange={(e) => setNombre(e.target.value)} /></label>
          <label className="etiqueta-campo">Correo<input className="campo" type="email" value={correo} onChange={(e) => setCorreo(e.target.value)} /></label>
          <div className="flex flex-wrap justify-end gap-2 sm:col-span-2">
            {encuesta && (
              <button type="button" className="btn btn-secundario" onClick={() => { navigator.clipboard.writeText(encuesta.enlace); setAviso({ ok: true, texto: "Enlace copiado. Puedes pegarlo en un correo o en WhatsApp." }); }}>
                <Copy className="ico" /> Copiar enlace
              </button>
            )}
            <button type="button" className="btn" disabled={ocupado || !correo} onClick={() => mandar(true)}>{ocupado ? <Loader2 className="ico animate-spin" /> : <Send className="ico" />} {encuesta?.enviada_en ? "Reenviar" : "Enviar encuesta"}</button>
          </div>
        </div>
      ) : <p className="text-sm text-suave">{encuesta?.enviada_en ? "Esperando la respuesta del cliente." : "El controller la envía al cerrar el proyecto."}</p>}
      {aviso && <p role="status" className={`mt-3 text-sm ${aviso.ok ? "text-acento" : "text-error"}`}>{aviso.texto}</p>}
    </Seccion>
  );
}
