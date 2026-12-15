"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertTriangle, CheckCircle2, Circle, FileImage, Loader2, Lock, Upload, XCircle } from "lucide-react";
import { enviar, enviarConfirmando } from "@/lib/cliente";
import { cop, fecha, pct } from "@/lib/formato";
import { ROLES_CIERRE, type Aprobacion, type RolCierre } from "@/lib/cierre";
import { Seccion } from "@/components/ui";

type OrdenSaldo = { id: string; codigo: string; proveedor: string; saldo: number; valor: number; facturado: number; decision: "provisionar" | "liberar" | null; nota: string | null };

export default function Cierre(props: {
  id: string; estado: string; notas: string; aprobaciones: Aprobacion[]; requeridas: RolCierre[];
  puedoAprobar: RolCierre[]; esController: boolean;
  ordenes: OrdenSaldo[]; bloqueos: string[]; advertencias: string[];
  pg: { ingresos: number; costoReal: number; provisiones: number; comision: number; liberado: number; utilidad: number; margen: number; margenAprobado: number | null; facturado: number; cartera: number; porFacturar: number; horas: number; costoEquipo: number; utilidadDespuesEquipo: number };
  cerradoEn: string | null;
  verificacion: { ocsRecibidas: boolean; provisionesCruzadas: boolean; pantallazo: string | null; provisiones: { periodo: string; provision: number; reclasificar: number }[] };
}) {
  const router = useRouter();
  const [notas, setNotas] = useState(props.notas);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);
  const abierto = props.estado === "ejecutado";

  async function correr(clave: string, fn: () => Promise<unknown>, ok?: string) {
    setOcupado(clave);
    setAviso(null);
    try {
      const r = await fn();
      if (r === null) return;
      if (ok) setAviso({ ok: true, texto: ok });
      router.refresh();
    } catch (e) {
      setAviso({ ok: false, texto: (e as Error).message });
    } finally {
      setOcupado(null);
    }
  }
  const patch = (cuerpo: Record<string, unknown>) => enviar(`/api/proyectos/${props.id}/cierre`, "PATCH", cuerpo);
  const listo = props.bloqueos.length === 0;
  const v = props.verificacion;
  const dif = props.pg.margenAprobado !== null ? props.pg.margen - props.pg.margenAprobado : null;

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="flex flex-col gap-6">
        {props.cerradoEn && (
          <p className="tarjeta flex items-center gap-2 px-5 py-4 text-sm"><Lock className="size-4 text-primario" /> Proyecto cerrado el {fecha(props.cerradoEn)}. El acta queda como registro; para cambiarla, reabre el proyecto.</p>
        )}

        <Seccion titulo="Saldos de órdenes de compra" detalle="Provisionar: se espera la factura y el saldo sigue como costo. Liberar: el proveedor no facturará más y el saldo sale del costo." sinRelleno>
          {props.ordenes.length === 0 ? <p className="px-5 py-6 text-sm text-suave">Ninguna orden emitida tiene saldo. Todo lo comprometido ya se facturó.</p> : (
            <ul className="divide-y divide-borde">
              {props.ordenes.map((o) => (
                <li key={o.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                  <div className="min-w-48 flex-1">
                    <p className="text-sm font-semibold"><span className="whitespace-nowrap">{o.codigo}</span> · {o.proveedor}</p>
                    <p className="text-xs text-suave">{cop(o.facturado)} facturado de {cop(o.valor)} · saldo <span className="font-semibold text-texto">{cop(o.saldo)}</span></p>
                  </div>
                  <div className="segmento" role="group" aria-label={`Saldo de ${o.codigo}`}>
                    {(["provisionar", "liberar"] as const).map((d) => (
                      <button key={d} type="button" aria-pressed={o.decision === d} disabled={!abierto || !props.esController || !!ocupado}
                        onClick={() => correr(o.id, () => patch({ orden_id: o.id, decision: o.decision === d ? null : d }))}>
                        {d === "provisionar" ? "Provisionar" : "Liberar"}
                      </button>
                    ))}
                  </div>
                  {ocupado === o.id && <Loader2 className="size-4 animate-spin text-suave" />}
                </li>
              ))}
            </ul>
          )}
        </Seccion>

        <Seccion titulo="Verificación con contabilidad" detalle="Según el calendario de cierre de Gaspar. Si el resultado coincide con el estimado, se cierra y se guarda el pantallazo.">
          <div className="flex flex-col gap-4 text-sm">
            <label className="flex items-start gap-2">
              <input type="checkbox" className="mt-0.5 size-4 accent-[var(--color-primario)]" checked={v.ocsRecibidas} disabled={!abierto || !props.esController || !!ocupado}
                onChange={(e) => correr("ocs", () => patch({ ocs_recibidas: e.target.checked }))} />
              <span><b>Órdenes de compra recibidas.</b> Todas las órdenes del proyecto están recibidas en el sistema contable.</span>
            </label>
            {v.provisiones.length > 0 && (
              <div className="flex flex-col gap-2">
                <label className="flex items-start gap-2">
                  <input type="checkbox" className="mt-0.5 size-4 accent-[var(--color-primario)]" checked={v.provisionesCruzadas} disabled={!abierto || !props.esController || !!ocupado}
                    onChange={(e) => correr("prov", () => patch({ provisiones_cruzadas: e.target.checked }))} />
                  <span><b>Ingreso cruzado con las provisiones.</b> Contabilidad tiene el aviso para reclasificar el ingreso provisionado en los cierres mensuales.</span>
                </label>
                <ul className="ml-6 flex flex-col gap-1 text-xs text-suave">
                  {v.provisiones.map((x) => (
                    <li key={x.periodo} className="flex justify-between gap-4"><span>Cierre de {x.periodo}</span><span className="tabular-nums">{x.provision >= 0 ? "provisión" : "diferido"} {cop(Math.abs(x.provision))}{x.reclasificar ? ` · reclasificado del anticipo ${cop(x.reclasificar)}` : ""}</span></li>
                  ))}
                </ul>
              </div>
            )}
            <div className="flex flex-wrap items-center gap-3">
              {v.pantallazo ? <CheckCircle2 className="size-5 text-acento" /> : <Circle className="size-5 text-borde" />}
              <div className="flex-1">
                <p><b>Pantallazo del sistema contable</b></p>
                {v.pantallazo
                  ? <a href={`/api/archivo?bucket=documentos&ruta=${encodeURIComponent(v.pantallazo)}`} target="_blank" className="inline-flex items-center gap-1 text-xs"><FileImage className="size-3.5" /> Ver el pantallazo</a>
                  : <p className="text-xs text-suave">Con el resultado del centro de costo del proyecto.</p>}
              </div>
              {abierto && props.esController && (
                <label className="btn btn-secundario cursor-pointer">
                  {ocupado === "pantallazo" ? <Loader2 className="ico animate-spin" /> : <Upload className="ico" />} {v.pantallazo ? "Cambiar" : "Adjuntar"}
                  <input type="file" accept="image/*,application/pdf" className="sr-only" onChange={(e) => {
                    const archivo = e.target.files?.[0];
                    if (!archivo) return;
                    const fd = new FormData(); fd.set("archivo", archivo);
                    correr("pantallazo", () => enviar(`/api/proyectos/${props.id}/cierre/pantallazo`, "POST", fd), "Pantallazo guardado.");
                  }} />
                </label>
              )}
            </div>
          </div>
        </Seccion>

        <Seccion titulo="Observaciones del cierre" detalle="Lo que salió bien, lo que hay que cuidar la próxima vez y cualquier acuerdo con el cliente o los proveedores.">
          <textarea className="campo min-h-28 w-full" aria-label="Observaciones del cierre" value={notas} disabled={!abierto} onChange={(e) => setNotas(e.target.value)} />
          {abierto && notas !== props.notas && (
            <div className="mt-3 flex justify-end">
              <button className="btn btn-secundario" disabled={!!ocupado} onClick={() => correr("notas", () => patch({ notas }), "Observaciones guardadas.")}>{ocupado === "notas" && <Loader2 className="ico animate-spin" />} Guardar observaciones</button>
            </div>
          )}
        </Seccion>

        <Seccion titulo="Aprobaciones" detalle="El ejecutivo de cuenta y el productor confirman que el proyecto quedó completo; Controlling aprueba el cierre.">
          <ul className="flex flex-col gap-3">
            {props.requeridas.map((r) => {
              const a = props.aprobaciones.find((x) => x.rol === r);
              const puedo = abierto && props.puedoAprobar.includes(r);
              return (
                <li key={r} className="flex flex-wrap items-center gap-3">
                  {a ? <CheckCircle2 className="size-5 text-acento" /> : <Circle className="size-5 text-borde" />}
                  <div className="flex-1">
                    <p className="text-sm font-semibold">{ROLES_CIERRE[r]}</p>
                    <p className="text-xs text-suave">{a ? `${a.nombre} · ${fecha(a.fecha)}` : "Pendiente"}</p>
                  </div>
                  {puedo && (a
                    ? <button className="btn btn-secundario" disabled={!!ocupado} onClick={() => correr(r, () => patch({ retirar: r }))}>Retirar</button>
                    : <button className="btn" disabled={!!ocupado} onClick={() => correr(r, () => patch({ aprobar: r }))}>{ocupado === r && <Loader2 className="ico animate-spin" />} Aprobar</button>)}
                </li>
              );
            })}
          </ul>
        </Seccion>
      </div>

      <div className="flex flex-col gap-6 xl:sticky xl:top-6">
        <Seccion titulo="Resultado final" detalle={props.cerradoEn ? "Foto guardada al cerrar" : "Así cerraría hoy"}>
          <dl className="flex flex-col gap-2 text-sm">
            <Linea t="Ingresos sin IVA" v={cop(props.pg.ingresos)} />
            <Linea t="Costos facturados" v={`− ${cop(props.pg.costoReal)}`} />
            <Linea t="Saldos provisionados" v={`− ${cop(props.pg.provisiones)}`} />
            {props.pg.comision > 0 && <Linea t="Comisión por referencia de cliente" v={`− ${cop(props.pg.comision)}`} />}
            {props.pg.liberado > 0 && <Linea t="Saldos liberados" v={cop(props.pg.liberado)} tenue />}
            <Linea t="Utilidad final" v={cop(props.pg.utilidad)} fuerte />
            <Linea t="Margen final" v={pct(props.pg.margen)} />
            {props.pg.horas > 0 && (
              <>
                <Linea t={`Horas del equipo (${props.pg.horas.toLocaleString("es-CO")} h)`} v={props.pg.costoEquipo ? `− ${cop(props.pg.costoEquipo)}` : "Sin costo por hora"} />
                {props.pg.costoEquipo > 0 && <Linea t="Utilidad después de horas" v={cop(props.pg.utilidadDespuesEquipo)} fuerte />}
              </>
            )}
            {dif !== null && <Linea t="Contra el aprobado" v={`${dif >= 0 ? "+" : "−"} ${pct(Math.abs(dif))}`} color={dif >= 0 ? "text-acento" : "text-error"} />}
          </dl>
          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-borde pt-4 text-sm">
            <div><p className="text-xs text-suave">Por facturar</p><p className="cifra">{cop(props.pg.porFacturar)}</p></div>
            <div><p className="text-xs text-suave">Cartera</p><p className="cifra">{cop(props.pg.cartera)}</p></div>
          </div>
        </Seccion>

        {abierto && (
          <section className="tarjeta flex flex-col gap-3 p-5">
            <p className="font-bold">Antes de cerrar</p>
            {props.bloqueos.map((b) => <p key={b} className="flex gap-2 text-sm text-error"><XCircle className="mt-0.5 size-4 shrink-0" /> {b}</p>)}
            {props.advertencias.map((b) => <p key={b} className="flex gap-2 text-sm text-alerta"><AlertTriangle className="mt-0.5 size-4 shrink-0" /> {b}</p>)}
            {listo && !props.advertencias.length && <p className="flex gap-2 text-sm text-acento"><CheckCircle2 className="mt-0.5 size-4 shrink-0" /> Todo listo para cerrar.</p>}
            {props.esController && (
              <button className="btn mt-1 justify-center" disabled={!listo || !!ocupado}
                onClick={() => correr("cerrar", () => enviarConfirmando(`/api/proyectos/${props.id}/cierre`, "POST", {}), "Proyecto cerrado.")}>
                {ocupado === "cerrar" ? <Loader2 className="ico animate-spin" /> : <Lock className="ico" />} Cerrar proyecto
              </button>
            )}
          </section>
        )}
        {aviso && <p role="status" className={`text-sm ${aviso.ok ? "text-acento" : "text-error"}`}>{aviso.texto}</p>}
      </div>
    </div>
  );
}

function Linea({ t, v, fuerte, tenue, color }: { t: string; v: string; fuerte?: boolean; tenue?: boolean; color?: string }) {
  return (
    <div className={`flex justify-between gap-4 ${fuerte ? "border-t border-borde pt-2 font-bold" : ""} ${tenue ? "text-suave" : ""}`}>
      <dt className={fuerte ? "" : "text-suave"}>{t}</dt>
      <dd className={`tabular-nums ${color ?? ""}`}>{v}</dd>
    </div>
  );
}
