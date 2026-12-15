"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, Loader2, Send, X } from "lucide-react";
import { enviar } from "@/lib/cliente";
import { cop, fecha } from "@/lib/formato";
import { ESTADOS_ANTICIPO, TIPOS_ANTICIPO, type SaldoAnticipo } from "@/lib/anticipos";

export type FilaAnticipo = {
  id: string; codigo: string; persona: string; proyecto: string | null; concepto: string; valor: number; estado: string;
  necesita_para: string | null; motivo_rechazo: string | null; solicitado_en: string; entregado_en: string | null; cuenta: SaldoAnticipo; mio: boolean;
  tipo: string | null; aprobador: string | null; validado: boolean;
  puedoValidar?: boolean; puedoAprobar?: boolean;
};

const miles = (n: number) => (n ? n.toLocaleString("es-CO") : "");

// Solicitud de anticipo de la persona.
export function SolicitarAnticipo({ proyectos, aprobadores }: { proyectos: { id: string; nombre: string }[]; aprobadores: { id: string; nombre: string }[] }) {
  const router = useRouter();
  const VACIO = { concepto: "", valor: 0, proyecto_id: "", necesita_para: "", tipo: "", aprobador_id: "" };
  const [v, setV] = useState(VACIO);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);
  async function enviarSolicitud(e: React.FormEvent) {
    e.preventDefault();
    setOcupado(true);
    setAviso(null);
    try {
      const r = await enviar<{ ok: boolean; aviso: string | null }>("/api/anticipos", "POST", v);
      setV(VACIO);
      setAviso({ ok: !r.aviso, texto: r.aviso ?? "Solicitud enviada. Primero la valida Controlling y luego la aprueba quien elegiste." });
      router.refresh();
    } catch (err) {
      setAviso({ ok: false, texto: (err as Error).message });
    } finally {
      setOcupado(false);
    }
  }
  return (
    <form onSubmit={enviarSolicitud} className="grid gap-3 sm:grid-cols-2">
      <fieldset className="flex flex-col gap-2 sm:col-span-2">
        <legend className="etiqueta-campo mb-1">Tipo de anticipo</legend>
        {Object.entries(TIPOS_ANTICIPO).map(([k, t]) => (
          <label key={k} className="flex items-start gap-2 text-sm">
            <input type="radio" name="tipo" className="mt-1 accent-[var(--color-primario)]" checked={v.tipo === k} onChange={() => setV({ ...v, tipo: k })} />
            <span><b>{t.texto}.</b> <span className="text-suave">{t.ayuda}</span></span>
          </label>
        ))}
      </fieldset>
      <label className="etiqueta-campo sm:col-span-2">Para qué es
        <input className="campo" value={v.concepto} onChange={(e) => setV({ ...v, concepto: e.target.value })} placeholder="Transporte y alimentación del montaje en Cartagena" />
      </label>
      <label className="etiqueta-campo">Valor
        <input className="campo num" inputMode="numeric" value={miles(v.valor)} onChange={(e) => setV({ ...v, valor: Number(e.target.value.replace(/\D/g, "")) || 0 })} />
      </label>
      <label className="etiqueta-campo">Lo necesito el
        <input type="date" className="campo" value={v.necesita_para} onChange={(e) => setV({ ...v, necesita_para: e.target.value })} />
      </label>
      <label className="etiqueta-campo sm:col-span-2">Proyecto
        <select className="campo" value={v.proyecto_id} onChange={(e) => setV({ ...v, proyecto_id: e.target.value })} required>
          <option value="" disabled>Elige el proyecto</option>
          {proyectos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
        </select>
      </label>
      <label className="etiqueta-campo sm:col-span-2">Aprueba el gasto
        <select className="campo" value={v.aprobador_id} onChange={(e) => setV({ ...v, aprobador_id: e.target.value })} required>
          <option value="" disabled>Elige quién aprueba</option>
          {aprobadores.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
        </select>
      </label>
      <div className="flex justify-end sm:col-span-2">
        <button className="btn" disabled={ocupado}>{ocupado ? <Loader2 className="ico animate-spin" /> : <Send className="ico" />} Solicitar anticipo</button>
      </div>
      {aviso && <p role="status" className={`text-sm sm:col-span-2 ${aviso.ok ? "text-acento" : "text-alerta"}`}>{aviso.texto}</p>}
    </form>
  );
}

// Lista de anticipos con las acciones que el rol permite.
export function ListaAnticipos({ filas, aprueba, entrega, verPersona }: { filas: FilaAnticipo[]; aprueba: boolean; entrega: boolean; verPersona: boolean }) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [error, setError] = useState("");
  async function accion(id: string, cuerpo: Record<string, unknown>) {
    setOcupado(id);
    setError("");
    try {
      await enviar(`/api/anticipos/${id}`, "PATCH", cuerpo);
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setOcupado(null);
    }
  }
  if (!filas.length) return <p className="px-5 py-6 text-sm text-suave">No hay anticipos en esta vista.</p>;
  return (
    <div>
      {error && <p role="alert" className="px-5 pt-3 text-sm text-error">{error}</p>}
      <ul className="divide-y divide-borde">
        {filas.map((a) => (
          <li key={a.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
            <div className="min-w-56 flex-1">
              <p className="text-sm font-semibold">{a.codigo} · {cop(a.valor)} <span className={`etiqueta ml-1 ${a.estado === "legalizado" ? "etiqueta-verde" : a.estado === "rechazado" ? "etiqueta-gris" : ""}`}>{a.estado === "solicitado" ? (a.validado ? `Por aprobar${a.aprobador ? ` · ${a.aprobador}` : ""}` : "Por validar · Controlling") : ESTADOS_ANTICIPO[a.estado]}</span></p>
              <p className="text-xs text-suave">{[verPersona ? a.persona : null, a.tipo ? TIPOS_ANTICIPO[a.tipo]?.texto : null, a.concepto, a.proyecto, a.necesita_para ? `para el ${fecha(a.necesita_para)}` : null].filter(Boolean).join(" · ")}</p>
              {a.estado === "rechazado" && a.motivo_rechazo && <p className="text-xs text-error">Motivo: {a.motivo_rechazo}</p>}
              {(a.estado === "entregado" || a.estado === "legalizado") && (
                <p className="text-xs text-suave">
                  Legalizado {cop(a.cuenta.legalizado)}{a.cuenta.enRevision ? ` · ${cop(a.cuenta.enRevision)} en revisión` : ""} ·{" "}
                  {a.cuenta.aFavor ? <span className="font-semibold text-acento">{cop(a.cuenta.aFavor)} a favor de la persona</span>
                    : <span className={a.cuenta.porReintegrar ? "font-semibold text-texto" : ""}>saldo {cop(a.cuenta.porReintegrar)}</span>}
                </p>
              )}
            </div>
            {ocupado === a.id && <Loader2 className="size-4 animate-spin text-suave" />}
            {aprueba && !a.mio && a.estado === "solicitado" && (a.puedoValidar || a.puedoAprobar) && (
              <>
                <button className="btn" disabled={!!ocupado} onClick={() => accion(a.id, { accion: a.validado ? "aprobar" : "validar" })}><Check className="ico" /> {a.validado ? "Aprobar" : a.puedoAprobar ? "Validar y aprobar" : "Validar"}</button>
                <button className="btn btn-secundario" disabled={!!ocupado} onClick={() => { const m = window.prompt("¿Por qué se rechaza?"); if (m) accion(a.id, { accion: "rechazar", motivo: m }); }}><X className="ico" /> Rechazar</button>
              </>
            )}
            {entrega && a.estado === "aprobado" && (
              <button className="btn" disabled={!!ocupado} onClick={() => { const r = window.prompt("Referencia de la transferencia o del pago (opcional)", ""); if (r !== null) accion(a.id, { accion: "entregar", referencia: r }); }}>Marcar entregado</button>
            )}
            {entrega && a.estado === "entregado" && (
              <button className="btn btn-secundario" disabled={!!ocupado || a.cuenta.enRevision > 0} title={a.cuenta.enRevision ? "Hay gastos por revisar" : undefined}
                onClick={() => window.confirm(a.cuenta.porReintegrar ? `¿Cerrar ${a.codigo}? La persona debe reintegrar ${cop(a.cuenta.porReintegrar)}.` : a.cuenta.aFavor ? `¿Cerrar ${a.codigo}? Hay que reembolsarle ${cop(a.cuenta.aFavor)} a la persona.` : `¿Cerrar ${a.codigo}? Quedó en cero.`) && accion(a.id, { accion: "cerrar" })}>
                Cerrar anticipo
              </button>
            )}
            {a.mio && a.estado === "solicitado" && (
              <button className="btn btn-secundario" disabled={!!ocupado} onClick={() => window.confirm("¿Cancelar la solicitud?") && accion(a.id, { accion: "cancelar" })}>Cancelar</button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

// Reembolsos pendientes: contabilidad selecciona y marca como pagados.
export function Reembolsos({ filas }: { filas: { id: string; persona: string; fecha: string; concepto: string; valor: number; proyecto: string | null }[] }) {
  const router = useRouter();
  const [sel, setSel] = useState<string[]>([]);
  const [ocupado, setOcupado] = useState(false);
  if (!filas.length) return <p className="px-5 py-6 text-sm text-suave">No hay reembolsos pendientes.</p>;
  const total = filas.filter((f) => sel.includes(f.id)).reduce((s, f) => s + f.valor, 0);
  return (
    <div>
      <div className="overflow-x-auto">
        <table className="tabla tabla-compacta min-w-[40rem]">
          <thead><tr><th className="w-8"><span className="sr-only">Elegir</span></th><th>Persona</th><th>Gasto</th><th className="num">Valor</th></tr></thead>
          <tbody>
            {filas.map((f) => (
              <tr key={f.id}>
                <td><input type="checkbox" aria-label={`Reembolsar ${f.concepto}`} checked={sel.includes(f.id)} onChange={(e) => setSel(e.target.checked ? [...sel, f.id] : sel.filter((x) => x !== f.id))} /></td>
                <td className="font-medium">{f.persona}</td>
                <td className="text-sm">{f.concepto}<div className="text-xs text-suave">{fecha(f.fecha)}{f.proyecto ? ` · ${f.proyecto}` : ""}</div></td>
                <td className="num">{cop(f.valor)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-end gap-3 border-t border-borde px-5 py-3">
        {sel.length > 0 && <span className="text-sm text-suave">{sel.length} seleccionados · {cop(total)}</span>}
        <button className="btn" disabled={!sel.length || ocupado} onClick={async () => {
          const ref = window.prompt("Referencia del pago (opcional)", "");
          if (ref === null) return;
          setOcupado(true);
          await enviar("/api/reembolsos", "POST", { ids: sel, referencia: ref }).catch(() => null);
          setSel([]);
          setOcupado(false);
          router.refresh();
        }}>{ocupado && <Loader2 className="ico animate-spin" />} Marcar como reembolsados</button>
      </div>
    </div>
  );
}
