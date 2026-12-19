import Link from "next/link";
import { redirect } from "next/navigation";
import { Banknote, CalendarClock, FileText, HandCoins, Smile, Target, TrendingUp, Wallet } from "lucide-react";
import { puede, usuarioActual } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { datosAnalisis } from "@/lib/analisis-datos";
import { utilidadProyecto, nps } from "@/lib/analisis";
import { facturasCliente } from "@/lib/facturas";
import { ingresos, saldoFactura, diasVencida } from "@/lib/ingresos";
import { ordenes, provisionVigente } from "@/lib/ordenes";
import { GANADO, flujoEsperado, ganadoEn, motivosPerdida, porComercial, porMes, ultimosMeses, type ProyectoEmbudo } from "@/lib/embudo";
import { cop, hoyBogota, pct } from "@/lib/formato";
import { Encabezado, Indicador, Seccion, Vacio } from "@/components/ui";

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const nombreMes = (m: string) => `${MESES[Number(m.slice(5, 7)) - 1]} ${m.slice(2, 4)}`;
const millones = (n: number) => (Math.abs(n) >= 1e6 ? `${(n / 1e6).toLocaleString("es-CO", { maximumFractionDigits: 1 })} M` : cop(n));

export default async function Indicadores() {
  const u = await usuarioActual();
  if (!puede(u, "verIndicadores")) redirect("/panel");

  const hoy = hoyBogota();
  const anio = hoy.slice(0, 4);
  const [{ filas: clientes, proyectos }, facturas, ocs, { data: horasAnio }, { data: encuestas }] = await Promise.all([
    datosAnalisis(), facturasCliente(), ordenes({ estado: "emitida" }),
    supabaseAdmin().from("registro_hora").select("horas, costo_hora").gte("fecha", `${anio}-01-01`),
    supabaseAdmin().from("encuesta").select("nota").not("nota", "is", null),
  ]);

  const emb: (ProyectoEmbudo & { id: string })[] = proyectos.map((p) => ({
    id: p.id, estado: p.estado, comercial: p.comercial, valor: p.resumen.subtotalSinIva,
    utilidad: utilidadProyecto({ cliente_id: p.cliente_id, cliente: p.cliente, estado: p.estado, ventas: p.resumen.subtotalSinIva, costoReal: p.resumen.costoReal, costoPresupuestado: p.resumen.costoPresupuestado }),
    creado_en: p.creado_en, presentado_en: p.presentado_en, aprobado_en: p.aprobado_en, perdido_en: p.perdido_en, motivo_perdida: p.motivo_perdida,
  }));
  const ganadosAnio = emb.filter((p) => GANADO.has(p.estado) && ganadoEn(p).slice(0, 4) === anio);
  const ventasAnio = ganadosAnio.reduce((s, p) => s + p.valor, 0);
  const utilidadAnio = ganadosAnio.reduce((s, p) => s + p.utilidad, 0);
  const decididasAnio = emb.filter((p) => (GANADO.has(p.estado) && ganadoEn(p).slice(0, 4) === anio) || (p.estado === "perdido" && (p.perdido_en ?? p.creado_en).slice(0, 4) === anio));
  const abiertas = emb.filter((p) => p.estado === "propuesta");

  const signo = (t: string) => (t === "nota_credito" ? -1 : 1);
  const emitidas = facturas.filter((f) => f.estado === "emitida");
  const facturadoAnio = emitidas.filter((f) => (f.fecha ?? "").startsWith(anio)).reduce((s, f) => s + signo(f.tipo) * f.valor, 0);
  const recaudadoAnio = emitidas.flatMap((f) => f.pagos).filter((p) => p.fecha.startsWith(anio)).reduce((s, p) => s + p.valor + p.retenciones, 0);
  const cartera = emitidas.reduce((s, f) => s + saldoFactura(f), 0);
  const vencida = emitidas.filter((f) => diasVencida(f.vence, hoy) > 0).reduce((s, f) => s + saldoFactura(f), 0);
  const facturasDe = new Map<string, typeof facturas>();
  for (const f of facturas) facturasDe.set(f.proyecto_id, [...(facturasDe.get(f.proyecto_id) ?? []), f]);
  const porFacturar = emb.filter((p) => GANADO.has(p.estado)).reduce((s, p) => s + ingresos(p.valor, facturasDe.get(p.id) ?? [], hoy).porFacturar, 0);
  const provisiones = ocs.reduce((s, o) => s + provisionVigente(o), 0);
  const horas = (horasAnio ?? []).reduce((s, h) => s + +h.horas, 0);
  const costoHoras = (horasAnio ?? []).reduce((s, h) => s + +h.horas * +(h.costo_hora ?? 0), 0);
  const notas = (encuestas ?? []).map((e) => e.nota as number);
  const npsTotal = nps(notas);

  const meses = porMes(emb, ultimosMeses(hoy, 12));
  const maxMes = Math.max(1, ...meses.map((m) => Math.max(m.ganado, m.presentado)));
  const comerciales = porComercial(emb);
  const motivos = motivosPerdida(emb);
  const flujo = flujoEsperado(emitidas, hoy);
  const maxFlujo = Math.max(1, ...flujo.map((f) => f.valor));
  const etiquetaFlujo = (k: string) => (k === "vencido" ? "Vencido" : k === "despues" ? "Más adelante" : k === "sin_fecha" ? "Sin fecha de pago" : nombreMes(k));
  const top = clientes.filter((c) => c.ventas > 0).slice(0, 8);
  const totalVentas = clientes.reduce((s, c) => s + c.ventas, 0);
  const sinPagos = facturas.length === 0;

  return (
    <main className="entrada flex flex-col gap-6">
      <Encabezado titulo="Indicadores" detalle={`Ventas, utilidad, caja y embudo comercial de ${anio}. Lo vendido cuenta en el mes en que pasó a producción.`} />

      <section className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Indicador icono={TrendingUp} tono="morado" titulo={`Ventas ${anio}`} valor={millones(ventasAnio)} detalle={`${ganadosAnio.length} ${ganadosAnio.length === 1 ? "proyecto ganado" : "proyectos ganados"}, sin IVA`} />
        <Indicador icono={Banknote} tono="verde" titulo="Utilidad bruta" valor={millones(utilidadAnio)} detalle={ventasAnio ? `Margen ${pct(utilidadAnio / ventasAnio)} · sin costo del equipo` : "Sin ventas este año"} />
        <Indicador icono={Target} tono="azul" titulo="Tasa de cierre" valor={decididasAnio.length ? pct(ganadosAnio.length / decididasAnio.length) : "—"} detalle={`${abiertas.length} ${abiertas.length === 1 ? "propuesta abierta" : "propuestas abiertas"} por ${millones(abiertas.reduce((s, p) => s + p.valor, 0))}`} href="/panel/proyectos?ver=propuesta" />
        <Indicador icono={Smile} tono="oscuro" titulo="NPS" valor={npsTotal === null ? "—" : String(npsTotal)} detalle={notas.length ? `${notas.length} ${notas.length === 1 ? "encuesta respondida" : "encuestas respondidas"}` : "Aún no hay encuestas respondidas"} />
        <Indicador icono={FileText} tono="morado" titulo={`Facturado ${anio}`} valor={millones(facturadoAnio)} detalle={`Por facturar de lo ganado: ${millones(porFacturar)}`} href="/panel/cartera" />
        <Indicador icono={HandCoins} tono="verde" titulo={`Recaudado ${anio}`} valor={millones(recaudadoAnio)} detalle="Con IVA, incluye retenciones" href="/panel/cartera" />
        <Indicador icono={Wallet} tono="ambar" titulo="Cartera" valor={millones(cartera)} detalle={vencida ? `${millones(vencida)} vencida` : "Nada vencido"} href="/panel/cartera" />
        <Indicador icono={CalendarClock} tono="azul" titulo={`Horas del equipo ${anio}`} valor={horas.toLocaleString("es-CO", { maximumFractionDigits: 1 })} detalle={costoHoras ? `Valoradas en ${millones(costoHoras)}` : "Sin costo por hora asignado"} href="/panel/horas" />
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <Seccion titulo="Ventas por mes" detalle="Últimos 12 meses, sin IVA">
          <div className="flex flex-col gap-4">
            <div className="flex h-48 items-end gap-1.5" role="img" aria-label={`Ventas ganadas por mes. ${meses.filter((m) => m.ganado).map((m) => `${nombreMes(m.mes)}: ${cop(m.ganado)}`).join("; ") || "Sin ventas en el periodo"}`}>
              {meses.map((m) => (
                <div key={m.mes} className="flex h-full flex-1 items-end justify-center gap-0.5" title={`${nombreMes(m.mes)} · presentado ${cop(m.presentado)} · ganado ${cop(m.ganado)}`}>
                  <div className="w-1/3 rounded-t-sm bg-azul/40" style={{ height: `${(m.presentado / maxMes) * 100}%` }} />
                  <div className="w-1/3 rounded-t-sm bg-primario" style={{ height: `${(m.ganado / maxMes) * 100}%` }} />
                </div>
              ))}
            </div>
            <div className="flex gap-1.5 text-[0.7rem] text-suave">{meses.map((m) => <span key={m.mes} className="flex-1 text-center">{nombreMes(m.mes).split(" ")[0]}</span>)}</div>
            <div className="flex gap-5 text-xs text-suave">
              <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-azul/40" />Propuestas presentadas</span>
              <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-primario" />Ganado</span>
            </div>
          </div>
        </Seccion>

        <Seccion titulo="Lo que debe entrar a caja" detalle={`Saldo de facturas emitidas: ${cop(cartera)}`}>
          {sinPagos || cartera === 0 ? (
            <Vacio icono={Wallet} titulo="Sin saldos por cobrar" texto="Cuando haya facturas emitidas con saldo, aquí verás cuándo deberían pagarse." />
          ) : (
            <ul className="flex flex-col gap-3">
              {flujo.filter((f) => f.valor || !["despues", "sin_fecha"].includes(f.clave)).map((f) => (
                <li key={f.clave} className="flex flex-col gap-1 text-sm">
                  <div className="flex justify-between"><span className={f.clave === "vencido" && f.valor ? "font-semibold text-error" : ""}>{etiquetaFlujo(f.clave)}</span><span className="cifra">{cop(f.valor)}</span></div>
                  <div className="h-2 overflow-hidden rounded-full bg-superficie-2"><div className={`h-full rounded-full ${f.clave === "vencido" ? "bg-error" : "bg-acento"}`} style={{ width: `${(f.valor / maxFlujo) * 100}%` }} /></div>
                </li>
              ))}
            </ul>
          )}
        </Seccion>
      </div>

      <Seccion titulo="Embudo por ejecutivo de cuenta" detalle="Tasa de cierre sobre propuestas decididas. Días de decisión: de presentada a aprobada." sinRelleno>
        {comerciales.length === 0 ? (
          <Vacio icono={Target} titulo="Sin propuestas presentadas" texto="Cuando el equipo presente propuestas, aquí verás cómo cierra cada ejecutivo de cuenta." />
        ) : (
          <div className="overflow-x-auto">
            <table className="tabla">
              <thead><tr><th>Ejecutivo de cuenta</th><th className="num">Presentadas</th><th className="num">Abiertas</th><th className="num">Ganadas</th><th className="num">Perdidas</th><th className="num">Tasa de cierre</th><th className="num">Días de decisión</th><th className="num">Ganado</th><th className="num">En juego</th></tr></thead>
              <tbody>
                {comerciales.map((c) => (
                  <tr key={c.comercial}>
                    <td className="font-semibold">{c.comercial}</td>
                    <td className="num">{c.presentadas}</td><td className="num">{c.abiertas}</td><td className="num">{c.ganadas}</td><td className="num">{c.perdidas}</td>
                    <td className="num">{c.tasa === null ? "—" : pct(c.tasa)}</td>
                    <td className="num">{c.diasDecision === null ? "—" : c.diasDecision}</td>
                    <td className="num">{cop(c.valorGanado)}</td><td className="num">{cop(c.valorAbierto)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Seccion>

      <div className="grid gap-6 xl:grid-cols-2">
        <Seccion titulo="Clientes que más venden" detalle={top.length ? `Los clientes clase A suman el 80 % de las ventas` : undefined} acciones={<Link href="/panel/clientes" className="text-sm">Ver todos</Link>}>
          {top.length === 0 ? (
            <Vacio icono={TrendingUp} titulo="Sin ventas aún" texto="Cuando haya proyectos ganados, aquí verás qué clientes pesan más." />
          ) : (
            <ul className="flex flex-col gap-3">
              {top.map((c) => (
                <li key={c.cliente_id} className="flex flex-col gap-1 text-sm">
                  <div className="flex items-center gap-2">
                    <span className={`etiqueta ${c.clase === "A" ? "" : "etiqueta-gris"}`}>{c.clase}</span>
                    <Link href={`/panel/clientes/${c.cliente_id}`} className="flex-1 truncate font-semibold text-texto">{c.cliente}</Link>
                    <span className="text-xs text-suave">{c.margen === null ? "" : `margen ${pct(c.margen)}`}</span>
                    <span className="cifra w-28 text-right">{cop(c.ventas)}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-superficie-2"><div className="h-full rounded-full bg-primario" style={{ width: `${totalVentas ? (c.ventas / totalVentas) * 100 : 0}%` }} /></div>
                </li>
              ))}
            </ul>
          )}
        </Seccion>

        <Seccion titulo="Por qué se pierden las propuestas" detalle={motivos.length ? (() => { const n = motivos.reduce((s, m) => s + m.n, 0); return n === 1 ? "Una propuesta perdida" : `${n} propuestas perdidas`; })() : undefined}>
          {motivos.length === 0 ? (
            <Vacio icono={Target} titulo="Ninguna propuesta perdida" texto="Al marcar una propuesta como perdida se pide el motivo; aquí verás el resumen." />
          ) : (
            <ul className="flex flex-col divide-y divide-borde text-sm">
              {motivos.map((m) => (
                <li key={m.motivo} className="flex items-center gap-3 py-2.5">
                  <span className="flex-1">{m.motivo}</span>
                  <span className="cifra w-8 text-right">{m.n}</span>
                  <span className="w-32 text-right text-xs tabular-nums text-suave">{cop(m.valor)}</span>
                </li>
              ))}
            </ul>
          )}
        </Seccion>
      </div>

      <p className="text-xs text-suave">Provisiones vigentes de órdenes de compra emitidas: {cop(provisiones)}. La utilidad del año usa el costo real en proyectos ejecutados o cerrados y el presupuestado en los demás.</p>
    </main>
  );
}
