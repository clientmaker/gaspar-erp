import { redirect } from "next/navigation";
import { Encabezado, Seccion } from "@/components/ui";
import { ListaAnticipos, Reembolsos, SolicitarAnticipo, type FilaAnticipo } from "@/components/anticipos";
import { puede, usuarioActual } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { anticipos, codigoAnticipo, type Anticipo } from "@/lib/anticipos-datos";
import { cop } from "@/lib/formato";
import { sociosPosibles } from "@/lib/socio";

export default async function Anticipos() {
  const u = (await usuarioActual())!;
  if (!puede(u, "legalizar") && !puede(u, "registrarFactura")) redirect("/panel");
  const aprueba = puede(u, "revisarCostos");
  const entrega = puede(u, "registrarFactura");
  const equipo = aprueba || entrega;
  const sb = supabaseAdmin();
  const [mios, todos, { data: proyectos }, { data: reemb }] = await Promise.all([
    anticipos({ usuarioId: u.id }),
    equipo ? anticipos() : Promise.resolve([] as Anticipo[]),
    sb.from("proyecto").select("id, codigo, nombre").in("estado", ["aprobado", "ejecutado"]).order("fecha_inicio", { ascending: false }),
    entrega ? sb.from("costo").select("id, fecha, concepto, valor, registrador:usuario!costo_registrado_por_fkey(nombre), proyecto(nombre)").eq("reembolsable", true).eq("estado", "aprobado").is("reembolsado_en", null).order("fecha") : Promise.resolve({ data: [] }),
  ]);
  const esAprobador = (a: Anticipo) => !a.aprobador_id || a.aprobador_id === u.id || u.rol === "admin";
  const fila = (a: Anticipo): FilaAnticipo => ({
    ...a, codigo: codigoAnticipo(a.numero), mio: a.usuario_id === u.id,
    puedoValidar: aprueba && !a.validado, puedoAprobar: a.validado ? esAprobador(a) : aprueba && esAprobador(a),
  });
  const porAprobar = todos.filter((a) => a.estado === "solicitado");
  const porEntregar = todos.filter((a) => a.estado === "aprobado");
  const abiertos = todos.filter((a) => a.estado === "entregado");
  const enCalle = abiertos.reduce((s, a) => s + a.cuenta.porReintegrar, 0);
  type R = { id: string; fecha: string; concepto: string; valor: number; registrador: unknown; proyecto: unknown };
  const reembolsos = ((reemb ?? []) as R[]).map((r) => ({ id: r.id, fecha: r.fecha, concepto: r.concepto, valor: +r.valor, persona: (r.registrador as { nombre: string } | null)?.nombre ?? "—", proyecto: (r.proyecto as { nombre: string } | null)?.nombre ?? null }));

  return (
    <main className="entrada flex flex-col gap-6">
      <Encabezado titulo="Anticipos y reembolsos" detalle={equipo ? `${abiertos.length === 1 ? "1 anticipo" : `${abiertos.length} anticipos`} por legalizar · ${cop(enCalle)} sin legalizar` : "Pide dinero por adelantado para los gastos de un proyecto y legalízalo con los soportes."} />
      {equipo && (
        <div className="grid items-start gap-6 xl:grid-cols-2">
          {aprueba && <Seccion titulo="Por aprobar" detalle="Controlling valida y luego aprueba quien la persona eligió." sinRelleno><ListaAnticipos filas={porAprobar.map(fila)} aprueba={aprueba} entrega={entrega} verPersona /></Seccion>}
          {entrega && <Seccion titulo="Por entregar" detalle="Aprobados; márcalos al transferir." sinRelleno><ListaAnticipos filas={porEntregar.map(fila)} aprueba={aprueba} entrega={entrega} verPersona /></Seccion>}
          <Seccion titulo="Por legalizar" detalle="Entregados; la persona carga los gastos contra el anticipo y contabilidad cierra el saldo." sinRelleno>
            <ListaAnticipos filas={abiertos.map(fila)} aprueba={aprueba} entrega={entrega} verPersona />
          </Seccion>
          {entrega && <Seccion titulo="Reembolsos pendientes" detalle="Viáticos aprobados que la persona pagó de su bolsillo, sin anticipo." sinRelleno><Reembolsos filas={reembolsos} /></Seccion>}
        </div>
      )}
      <div className="grid items-start gap-6 xl:grid-cols-2">
        {puede(u, "legalizar") && (
          <Seccion titulo="Solicitar anticipo">
            <SolicitarAnticipo proyectos={(proyectos ?? []).map((p) => ({ id: p.id, nombre: [p.codigo, p.nombre].filter(Boolean).join(" · ") }))} aprobadores={(await sociosPosibles()).filter((x) => x.id !== u.id)} />
          </Seccion>
        )}
        <Seccion titulo="Mis anticipos" sinRelleno><ListaAnticipos filas={mios.map(fila)} aprueba={false} entrega={false} verPersona={false} /></Seccion>
      </div>
    </main>
  );
}
