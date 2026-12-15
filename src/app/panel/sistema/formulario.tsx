"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Save } from "lucide-react";
import { enviar } from "@/lib/cliente";
import { cop, pct } from "@/lib/formato";
import { evaluarSobrecosto } from "@/lib/presupuesto";
import { Seccion } from "@/components/ui";
import type { ConfigSistema } from "@/lib/config";

const miles = (n: number) => (n ? n.toLocaleString("es-CO", { maximumFractionDigits: 0 }) : "");
const aNumero = (s: string) => Number(s.replace(/\D/g, "")) || 0;
const aPct = (v: number | null) => (v === null ? "" : String(+(v * 100).toFixed(2)).replace(".", ","));
const dePct = (s: string) => (s.trim() === "" ? null : Number(s.replace(",", ".")) / 100);

const ALERTAS: { clave: keyof ConfigSistema; texto: string; ayuda: string }[] = [
  { clave: "dias_entrevista", texto: "Entrevista sin terminar", ayuda: "Días sin avance en la ficha de una propuesta nueva" },
  { clave: "dias_propuesta", texto: "Propuesta sin respuesta", ayuda: "Días desde que se presentó al cliente" },
  { clave: "dias_evento_proximo", texto: "Evento próximo", ayuda: "Días antes del inicio para avisar" },
  { clave: "dias_cierre", texto: "Cierre atrasado", ayuda: "Días después del evento sin cerrar el proyecto" },
  { clave: "dias_legalizacion", texto: "Legalización sin revisar", ayuda: "Días que un gasto puede esperar la revisión" },
];

export default function Formulario({ inicial }: { inicial: ConfigSistema }) {
  const router = useRouter();
  const [margen, setMargen] = useState(aPct(inicial.margen_minimo));
  const [bloquear, setBloquear] = useState(inicial.bloquear_bajo_margen);
  const [validar, setValidar] = useState(aPct(inicial.margen_validar));
  const [npsAuto, setNpsAuto] = useState(inicial.nps_automatico);
  const [tolPct, setTolPct] = useState(aPct(inicial.tolerancia_pct));
  const [tolValor, setTolValor] = useState(inicial.tolerancia_valor);
  const [dias, setDias] = useState(Object.fromEntries(ALERTAS.map((a) => [a.clave, String(inicial[a.clave])])) as Record<string, string>);
  const [empresa, setEmpresa] = useState({
    empresa_razon_social: inicial.empresa_razon_social ?? "",
    empresa_nit: inicial.empresa_nit ?? "",
    empresa_direccion: inicial.empresa_direccion ?? "",
    oc_condiciones: inicial.oc_condiciones ?? "",
  });
  const [tope, setTope] = useState(1_000_000);
  const [factura, setFactura] = useState(1_200_000);
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);

  const ejemplo = useMemo(() => evaluarSobrecosto(tope, factura, { pct: dePct(tolPct) ?? 0, valor: tolValor }), [tope, factura, tolPct, tolValor]);
  const permitido = Math.max(tope * (dePct(tolPct) ?? 0), tolValor);

  async function guardar() {
    setGuardando(true);
    setAviso(null);
    try {
      await enviar("/api/config/sistema", "PATCH", {
        margen_minimo: dePct(margen),
        margen_validar: dePct(validar),
        bloquear_bajo_margen: bloquear,
        nps_automatico: npsAuto,
        tolerancia_pct: dePct(tolPct) ?? 0,
        tolerancia_valor: tolValor,
        ...Object.fromEntries(Object.entries(dias).map(([k, v]) => [k, Number(v)])),
        ...empresa,
      });
      setAviso({ ok: true, texto: "Configuración guardada. Rige desde ya para aprobaciones y costos, y desde el próximo tablero para las alertas." });
      router.refresh();
    } catch (e) {
      setAviso({ ok: false, texto: (e as Error).message });
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[1fr_22rem]">
      <div className="flex flex-col gap-6">
        <Seccion titulo="Márgenes" detalle="Se revisa cuando el socio líder aprueba la propuesta y cuando Controlling la pasa a producción.">
          <div className="grid gap-5 md:grid-cols-[12rem_1fr]">
            <label className="etiqueta-campo">
              Margen mínimo de Gaspar
              <span className="flex items-center gap-2">
                <input className="campo num" inputMode="decimal" value={margen} placeholder="Sin definir" onChange={(e) => setMargen(e.target.value)} />
                <span className="text-sm text-suave">%</span>
              </span>
              <span className="text-xs font-normal">{margen.trim() === "" ? "Mientras esté vacío no se revisa." : "Sobre el valor a facturar sin IVA."}</span>
            </label>
            <label className="etiqueta-campo md:col-start-1">
              Validar desde
              <span className="flex items-center gap-2">
                <input className="campo num" inputMode="decimal" value={validar} placeholder="Sin definir" onChange={(e) => setValidar(e.target.value)} />
                <span className="text-sm text-suave">%</span>
              </span>
              <span className="text-xs font-normal">Por encima de este margen, el socio líder lo valida al aprobar la propuesta.</span>
            </label>
            <fieldset className="flex flex-col gap-2">
              <legend className="text-[0.8rem] font-semibold text-suave">Si una propuesta queda por debajo</legend>
              <label className="mt-1 flex items-start gap-2 text-sm">
                <input type="radio" name="bloquear" className="mt-1 accent-[var(--color-primario)]" checked={!bloquear} onChange={() => setBloquear(false)} />
                <span><b>Pedir confirmación.</b> Quien aprueba puede seguir de todos modos y queda en la bitácora con su nombre.</span>
              </label>
              <label className="flex items-start gap-2 text-sm">
                <input type="radio" name="bloquear" className="mt-1 accent-[var(--color-primario)]" checked={bloquear} onChange={() => setBloquear(true)} />
                <span><b>Bloquear.</b> No se aprueba ni pasa a producción hasta ajustar precios o costos.</span>
              </label>
            </fieldset>
          </div>
        </Seccion>

        <Seccion titulo="Tolerancia de sobrecosto" detalle="Al pasar a producción, el costo de cada partida queda como su tope. Un gasto que lo pase dentro de la tolerancia se registra con una nota; más allá, lo aprueba el socio líder del cliente.">
          <div className="grid gap-5 md:grid-cols-2">
            <label className="etiqueta-campo">
              Porcentaje sobre el tope
              <span className="flex items-center gap-2">
                <input className="campo num" inputMode="decimal" value={tolPct} placeholder="0" onChange={(e) => setTolPct(e.target.value)} />
                <span className="text-sm text-suave">%</span>
              </span>
            </label>
            <label className="etiqueta-campo">
              O un valor fijo en pesos
              <span className="flex items-center gap-2">
                <span className="text-sm text-suave">$</span>
                <input className="campo num" inputMode="numeric" value={miles(tolValor)} placeholder="0" onChange={(e) => setTolValor(aNumero(e.target.value))} />
              </span>
              <span className="text-xs font-normal">Útil para partidas pequeñas. Se usa el mayor de los dos.</span>
            </label>
          </div>
        </Seccion>

        <Seccion titulo="Alertas del tablero" detalle="Cuándo avisa el agente de las 5:00 a. m.">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {ALERTAS.map((a) => (
              <label key={a.clave} className="etiqueta-campo">
                {a.texto}
                <span className="flex items-center gap-2">
                  <input className="campo num w-24" type="number" min={1} max={365} value={dias[a.clave]} onChange={(e) => setDias({ ...dias, [a.clave]: e.target.value })} />
                  <span className="text-sm text-suave">días</span>
                </span>
                <span className="text-xs font-normal">{a.ayuda}</span>
              </label>
            ))}
          </div>
        </Seccion>

        <Seccion titulo="Órdenes de compra" detalle="Datos de Gaspar que van en el encabezado y las condiciones que ve el proveedor.">
          <div className="grid gap-4 md:grid-cols-3">
            <label className="etiqueta-campo">
              Razón social
              <input className="campo" value={empresa.empresa_razon_social} placeholder="Gaspar Experiential" onChange={(e) => setEmpresa({ ...empresa, empresa_razon_social: e.target.value })} />
            </label>
            <label className="etiqueta-campo">
              NIT
              <input className="campo" value={empresa.empresa_nit} placeholder="Pendiente" onChange={(e) => setEmpresa({ ...empresa, empresa_nit: e.target.value })} />
            </label>
            <label className="etiqueta-campo">
              Dirección
              <input className="campo" value={empresa.empresa_direccion} placeholder="Pendiente" onChange={(e) => setEmpresa({ ...empresa, empresa_direccion: e.target.value })} />
            </label>
            <label className="etiqueta-campo md:col-span-3">
              Condiciones de la orden
              <textarea className="campo min-h-24" value={empresa.oc_condiciones} placeholder="Plazo de pago, documentos que debe adjuntar la factura, a dónde enviarla…" onChange={(e) => setEmpresa({ ...empresa, oc_condiciones: e.target.value })} />
            </label>
          </div>
        </Seccion>

        <Seccion titulo="Encuesta de satisfacción" detalle="Al cerrar un proyecto se prepara una encuesta corta para el contacto principal del cliente.">
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" className="mt-1 accent-[var(--color-primario)]" checked={npsAuto} onChange={(e) => setNpsAuto(e.target.checked)} />
            <span><b>Enviarla sola al cerrar el proyecto.</b><span className="block text-suave">Si está apagado, la encuesta queda lista en la pestaña Cierre y Controlling decide cuándo enviarla.</span></span>
          </label>
        </Seccion>

        <div className="flex flex-wrap items-center justify-end gap-3">
          {aviso && <p className={`text-sm ${aviso.ok ? "text-acento" : "text-error"}`}>{aviso.texto}</p>}
          <button className="btn" disabled={guardando} onClick={guardar}><Save className="ico" /> {guardando ? "Guardando…" : "Guardar configuración"}</button>
        </div>
      </div>

      <aside className="tarjeta p-5 xl:sticky xl:top-6">
        <h2 className="font-bold">Así funciona</h2>
        <p className="mt-1 text-xs text-suave">Cambia los valores para probar la regla que estás configurando.</p>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <label className="etiqueta-campo">
            Tope de la partida
            <input className="campo num" inputMode="numeric" value={miles(tope)} onChange={(e) => setTope(aNumero(e.target.value))} />
          </label>
          <label className="etiqueta-campo">
            Llega la factura por
            <input className="campo num" inputMode="numeric" value={miles(factura)} onChange={(e) => setFactura(aNumero(e.target.value))} />
          </label>
        </div>
        <div aria-live="polite" className={`mt-4 rounded-xl p-4 text-sm leading-relaxed ${ejemplo.requiereAprobacion ? "bg-error/10" : ejemplo.tolerado ? "bg-alerta/10" : "bg-verde/10"}`}>
          {ejemplo.exceso <= 0 ? (
            <p><b className="text-acento">Pasa sin aviso.</b> La factura no supera el tope.</p>
          ) : ejemplo.requiereAprobacion ? (
            <p><b className="text-error">Necesita aprobación.</b> Supera el tope en {cop(ejemplo.exceso)} ({pct(ejemplo.pct)}) y la tolerancia permite {cop(permitido)}. Al aprobar el costo, el sistema le pide al socio líder del cliente confirmar el sobrecosto y lo deja en la bitácora. Si la registra contabilidad, queda por revisar.</p>
          ) : (
            <p><b className="text-alerta">Pasa con una nota.</b> Supera el tope en {cop(ejemplo.exceso)} ({pct(ejemplo.pct)}), dentro de la tolerancia de {cop(permitido)}. Queda anotado en la bitácora.</p>
          )}
        </div>
        <p className="mt-4 text-xs leading-relaxed text-suave">Los gastos sin partida se comparan con el costo total aprobado del proyecto. El agente de la mañana avisa de las partidas que pasaron su tope más allá de la tolerancia y de las cotizaciones que llegan por encima.</p>
      </aside>
    </div>
  );
}
