import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarCheck, Download, Scale } from "lucide-react";
import { puede, usuarioActual } from "@/lib/supabase/server";
import { datosProvision, periodoActual, periodoAnterior } from "@/lib/provision-datos";
import { cop, fecha, hoyBogota } from "@/lib/formato";
import { Encabezado, Indicador, Seccion, Vacio } from "@/components/ui";
import Enviar from "./enviar";

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const nombre = (p: string) => `${MESES[Number(p.slice(5)) - 1]} de ${p.slice(0, 4)}`;

export default async function CierreMensual({ searchParams }: { searchParams: Promise<{ periodo?: string }> }) {
  const u = await usuarioActual();
  if (!puede(u, "exportarSiigo")) redirect("/panel/costos");
  const hoy = hoyBogota();
  const sp = await searchParams;
  const periodo = /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.periodo ?? "") ? sp.periodo! : periodoActual(hoy);
  const filas = await datosProvision(periodo);
  const total = filas.reduce((s, f) => s + Math.max(0, f.provision), 0);
  const diferir = filas.reduce((s, f) => s + Math.max(0, -f.provision), 0);
  const reclasificar = filas.reduce((s, f) => s + f.reclasificar, 0);
  const enviados = filas.filter((f) => f.enviado);
  const ultimo = enviados.sort((a, b) => b.enviado!.en.localeCompare(a.enviado!.en))[0]?.enviado ?? null;
  const cambiados = filas.filter((f) => f.enviado && (Math.abs(f.enviado.provision - f.provision) > 1 || Math.abs(f.enviado.reclasificar - f.reclasificar) > 1)).length;
  const meses = Array.from({ length: 6 }, (_, i) => i).reduce<string[]>((l) => [...l, periodoAnterior(l[l.length - 1])], [periodoActual(hoy)]).slice(0, 6);

  return (
    <main className="entrada flex flex-col gap-6">
      <Encabezado
        ruta={[{ href: "/panel/costos", texto: "Costos" }]}
        titulo="Cierre del mes"
        detalle="Día 28 del calendario de Gaspar: mientras un proyecto está en ejecución, su utilidad queda en cero en contabilidad. Se reconoce como ingreso lo mismo que se lleva de costo."
        acciones={
          <div className="flex flex-wrap gap-2">
            <a className="btn btn-secundario no-underline" href={`/api/cierre-mensual/excel?periodo=${periodo}`}><Download className="ico" /> Excel para contabilidad</a>
            {puede(u, "aprobarProyecto") && filas.length > 0 && <Enviar periodo={periodo} reenvio={!!ultimo} />}
          </div>
        }
      />

      <nav className="segmento self-start" aria-label="Mes del cierre">
        {meses.map((m) => <Link key={m} href={`?periodo=${m}`} aria-current={m === periodo ? "page" : undefined} className="no-underline">{nombre(m)}</Link>)}
      </nav>

      <section className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Indicador icono={CalendarCheck} tono="morado" titulo="Proyectos en ejecución" valor={String(filas.length)} detalle={ultimo ? `Enviado el ${fecha(ultimo.en)}${ultimo.por ? ` por ${ultimo.por}` : ""}` : "Aún no se envía a contabilidad"} />
        <Indicador icono={Scale} tono="verde" titulo="Ingreso a provisionar" valor={cop(total)} detalle="Costo sin ingreso que lo cubra" />
        <Indicador icono={Scale} tono="azul" titulo="Reclasificar de anticipos" valor={cop(reclasificar)} detalle="Anticipos facturados que pasan a ingreso" />
        <Indicador icono={Scale} tono="ambar" titulo="Ingreso a diferir" valor={cop(diferir)} detalle="Facturado por encima del costo" />
      </section>

      {cambiados > 0 && (
        <p role="status" className="rounded-xl bg-alerta/10 px-4 py-3 text-sm text-alerta">
          <b>{cambiados === 1 ? "Un proyecto cambió" : `${cambiados} proyectos cambiaron`} desde el último envío.</b> Llegaron costos o facturas nuevas; vuelve a enviar el cierre para que contabilidad tenga los valores al día.
        </p>
      )}

      <Seccion titulo={`Proyectos · ${nombre(periodo)}`} detalle="Costo acumulado: costos aprobados en el sistema. Facturado: facturas y notas crédito emitidas, sin anticipos ni IVA." sinRelleno>
        {filas.length === 0 ? (
          <Vacio icono={CalendarCheck} titulo="Ningún proyecto en ejecución" texto="Cuando haya proyectos en producción o por cerrar, aquí verás cuánto ingreso provisionar cada mes." />
        ) : (
          <div className="overflow-x-auto">
            <table className="tabla tabla-compacta">
              <thead>
                <tr><th>Proyecto</th><th className="num">Costo acumulado</th><th className="num">Facturado</th><th className="num">Anticipos</th><th className="num">Reclasificar</th><th className="num">Provisionar o diferir</th><th className="num">Mes anterior</th></tr>
              </thead>
              <tbody>
                {filas.map((f) => (
                  <tr key={f.proyecto_id}>
                    <td className="min-w-56">
                      <Link href={`/panel/proyectos/${f.proyecto_id}?tab=facturacion`} className="font-semibold text-texto">{f.codigo ? `${f.codigo} · ` : ""}{f.nombre}</Link>
                      <p className="text-xs text-suave">{[f.cliente, f.centro_costo && `centro ${f.centro_costo}`].filter(Boolean).join(" · ")}</p>
                    </td>
                    <td className="num whitespace-nowrap">{cop(f.costo)}</td>
                    <td className="num whitespace-nowrap">{cop(f.facturado)}</td>
                    <td className="num whitespace-nowrap">{cop(f.anticipos)}</td>
                    <td className="num whitespace-nowrap">{f.reclasificar ? cop(f.reclasificar) : "—"}</td>
                    <td className={`num whitespace-nowrap font-semibold ${f.provision < 0 ? "text-alerta" : ""}`}>{f.provision === 0 ? "—" : f.provision > 0 ? cop(f.provision) : `− ${cop(-f.provision)}`}</td>
                    <td className="num whitespace-nowrap text-suave">{f.anterior === null ? "—" : cop(f.anterior)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Seccion>
    </main>
  );
}
