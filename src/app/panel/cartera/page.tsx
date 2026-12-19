import Link from "next/link";
import { redirect } from "next/navigation";
import { AlarmClock, FileClock, HandCoins, Wallet } from "lucide-react";
import { Encabezado, Indicador, Seccion, Vacio } from "@/components/ui";
import { puede, usuarioActual } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { facturasCliente, TIPOS_FACTURA } from "@/lib/facturas";
import { diasVencida, edad, EDADES, saldoFactura, totalFactura, type Edad } from "@/lib/ingresos";
import { cop, fecha, hoyBogota } from "@/lib/formato";

// Cartera: lo que los clientes deben, por antigüedad, y las facturas que contabilidad tiene por emitir.
export default async function Cartera() {
  const u = await usuarioActual();
  if (!puede(u, "solicitarFactura")) redirect("/panel");
  const hoy = hoyBogota();
  const [facturas, { data: proyectos }] = await Promise.all([
    facturasCliente(),
    supabaseAdmin().from("proyecto").select("id, nombre, codigo, cliente_id, cliente(nombre)"),
  ]);
  const proy = new Map((proyectos ?? []).map((p) => [p.id, { ...p, cliente: (p.cliente as unknown as { nombre: string } | null)?.nombre ?? "Sin cliente" }]));
  const abiertas = facturas.filter((f) => saldoFactura(f) > 0).map((f) => ({ ...f, saldo: saldoFactura(f), edad: edad(f.vence, hoy), dias: diasVencida(f.vence, hoy), p: proy.get(f.proyecto_id) }));
  const porEmitir = facturas.filter((f) => f.estado === "solicitada").map((f) => ({ ...f, p: proy.get(f.proyecto_id) }));
  const total = abiertas.reduce((s, f) => s + f.saldo, 0);
  const vencida = abiertas.filter((f) => f.dias > 0).reduce((s, f) => s + f.saldo, 0);
  const mas60 = abiertas.filter((f) => f.dias > 60).reduce((s, f) => s + f.saldo, 0);

  // Por cliente y por antigüedad.
  const clientes = new Map<string, { nombre: string; id: string | null; edades: Record<Edad, number>; total: number }>();
  for (const f of abiertas) {
    const k = f.p?.cliente_id ?? "—";
    const c = clientes.get(k) ?? { nombre: f.p?.cliente ?? "Sin cliente", id: f.p?.cliente_id ?? null, edades: { al_dia: 0, "1_30": 0, "31_60": 0, "61_90": 0, mas_90: 0 }, total: 0 };
    c.edades[f.edad] += f.saldo;
    c.total += f.saldo;
    clientes.set(k, c);
  }
  const filas = [...clientes.values()].sort((a, b) => b.total - a.total);
  const edades = Object.keys(EDADES) as Edad[];

  return (
    <main className="entrada flex flex-col gap-6">
      <Encabezado titulo="Cartera" detalle="Saldos por cobrar con IVA, según las facturas registradas en el sistema." />
      <section className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Indicador icono={Wallet} titulo="Por cobrar" valor={cop(total)} detalle={abiertas.length === 1 ? "1 factura abierta" : `${abiertas.length} facturas abiertas`} />
        <Indicador icono={AlarmClock} titulo="Vencida" valor={cop(vencida)} detalle={total ? `${Math.round((vencida / total) * 100)} % de la cartera` : undefined} tono="ambar" />
        <Indicador icono={HandCoins} titulo="Más de 60 días" valor={cop(mas60)} tono="oscuro" />
        <Indicador icono={FileClock} titulo="Por emitir" valor={String(porEmitir.length)} detalle={porEmitir.length ? cop(porEmitir.reduce((s, f) => s + totalFactura(f), 0)) + " con IVA" : "Sin solicitudes pendientes"} tono="azul" />
      </section>

      {porEmitir.length > 0 && (
        <Seccion titulo="Solicitudes por emitir" detalle="Emítelas en el sistema contable y registra el número desde la pestaña Facturación del proyecto." sinRelleno>
          <div className="overflow-x-auto">
            <table className="tabla min-w-[44rem]">
              <thead><tr><th>Proyecto</th><th>Documento</th><th>Pedida</th><th className="num">Sin IVA</th></tr></thead>
              <tbody>
                {porEmitir.map((f) => (
                  <tr key={f.id} className="fila-enlace">
                    <td><Link href={`/panel/proyectos/${f.proyecto_id}?tab=facturacion`} className="font-semibold">{f.p?.nombre}</Link><div className="text-xs text-suave">{f.p?.cliente}</div></td>
                    <td className="text-sm">{TIPOS_FACTURA[f.tipo]}: {f.concepto}</td>
                    <td className="whitespace-nowrap text-sm text-suave">{fecha(f.solicitada_en)}{f.solicitante ? ` · ${f.solicitante}` : ""}</td>
                    <td className="num">{cop(f.valor)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Seccion>
      )}

      <Seccion titulo="Cartera por cliente y antigüedad" sinRelleno>
        {filas.length === 0 ? <Vacio icono={Wallet} titulo="No hay saldos por cobrar" texto="Cuando contabilidad registre las facturas de los proyectos y sus pagos, aquí aparece lo que falta cobrar." /> : (
          <div className="overflow-x-auto">
            <table className="tabla min-w-[52rem]">
              <thead><tr><th>Cliente</th>{edades.map((e) => <th key={e} className="num">{EDADES[e]}</th>)}<th className="num">Total</th></tr></thead>
              <tbody>
                {filas.map((c) => (
                  <tr key={c.nombre}>
                    <td className="font-semibold">{c.id ? <Link href={`/panel/clientes/${c.id}`}>{c.nombre}</Link> : c.nombre}</td>
                    {edades.map((e) => <td key={e} className={`num ${c.edades[e] && e !== "al_dia" ? "text-error" : ""}`}>{c.edades[e] ? cop(c.edades[e]) : "—"}</td>)}
                    <td className="num font-bold">{cop(c.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Seccion>

      {abiertas.length > 0 && (
        <Seccion titulo="Facturas abiertas" sinRelleno>
          <div className="overflow-x-auto">
            <table className="tabla min-w-[52rem]">
              <thead><tr><th>Factura</th><th>Proyecto</th><th>Vence</th><th className="num">Total</th><th className="num">Saldo</th></tr></thead>
              <tbody>
                {abiertas.sort((a, b) => b.dias - a.dias).map((f) => (
                  <tr key={f.id}>
                    <td className="font-semibold">{TIPOS_FACTURA[f.tipo]} {f.numero}<div className="text-xs font-normal text-suave">{fecha(f.fecha)}</div></td>
                    <td><Link href={`/panel/proyectos/${f.proyecto_id}?tab=facturacion`}>{f.p?.nombre}</Link><div className="text-xs text-suave">{f.p?.cliente}</div></td>
                    <td className={`whitespace-nowrap text-sm ${f.dias ? "font-semibold text-error" : "text-suave"}`}>{f.vence ? (f.dias ? `Hace ${f.dias} días` : fecha(f.vence)) : "Sin fecha"}</td>
                    <td className="num">{cop(totalFactura(f))}</td>
                    <td className="num font-semibold">{cop(f.saldo)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Seccion>
      )}
    </main>
  );
}
