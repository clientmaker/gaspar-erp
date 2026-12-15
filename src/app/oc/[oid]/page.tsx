import { notFound, redirect } from "next/navigation";
import { puede, usuarioActual } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { configSistema } from "@/lib/config";
import { codigoOrden } from "@/lib/ordenes";
import { cop, fecha, rango } from "@/lib/formato";
import Marca from "@/components/marca";
import Imprimir from "./imprimir";

export const dynamic = "force-dynamic";

// Orden de compra lista para imprimir o guardar como PDF y enviar al proveedor.
export default async function OrdenImprimible({ params }: { params: Promise<{ oid: string }> }) {
  const { oid } = await params;
  const u = await usuarioActual();
  if (!u) redirect("/ingresar");
  if (!puede(u, "verPresupuesto")) redirect("/panel");
  const sb = supabaseAdmin();
  const { data: o } = await sb
    .from("orden_compra")
    .select("*, orden_compra_item(*), proyecto(codigo, centro_costo, nombre, ciudad, lugar, fecha_inicio, fecha_fin), emisor:usuario!orden_compra_emitida_por_fkey(nombre)")
    .eq("id", oid)
    .maybeSingle();
  if (!o) notFound();
  const cfg = await configSistema();
  const p = o.proyecto as unknown as { codigo: string | null; centro_costo: string | null; nombre: string; ciudad: string | null; lugar: string | null; fecha_inicio: string | null; fecha_fin: string | null };
  const items = (o.orden_compra_item as { id: string; descripcion: string; cantidad: number; dias: number; valor_unitario: number; valor_total: number }[]);
  const total = items.reduce((s, i) => s + Number(i.valor_total), 0);
  const emisor = (o.emisor as unknown as { nombre: string } | null)?.nombre;
  const pendiente = <span className="text-alerta">Pendiente</span>;

  return (
    <main className="oc-hoja mx-auto my-8 max-w-[52rem] overflow-hidden rounded-2xl bg-white shadow-[0_20px_60px_-20px_rgb(40_20_70/.35)] print:my-0 print:rounded-none print:shadow-none">
      <div className="flex items-center justify-between gap-4 bg-gradient-to-br from-[#8229d2] to-[#4b1784] px-10 py-7 text-white">
        <div>
          <Marca alto={30} />
          <p className="mt-3 text-xs text-white/80">{cfg.empresa_razon_social ?? "Gaspar Experiential"}{cfg.empresa_nit ? ` · NIT ${cfg.empresa_nit}` : ""}</p>
          {cfg.empresa_direccion && <p className="text-xs text-white/80">{cfg.empresa_direccion}</p>}
        </div>
        <div className="text-right">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-white/75">Orden de compra</p>
          <p className="cifra text-3xl">{codigoOrden(o.numero)}</p>
          {o.numero_siigo && <p className="text-xs text-white/80">Siigo {o.numero_siigo}</p>}
          <p className="text-xs text-white/80">{fecha(o.emitida_en ?? o.creado_en)}</p>
        </div>
      </div>

      {o.estado !== "emitida" && (
        <p className="bg-alerta/10 px-10 py-2 text-center text-sm font-semibold text-alerta">
          {o.estado === "borrador" ? "Borrador: esta orden aún no se ha emitido" : "Orden anulada"}
        </p>
      )}

      <div className="grid gap-6 px-10 py-7 sm:grid-cols-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-suave">Proveedor</p>
          <p className="mt-1 text-lg font-bold">{o.proveedor}</p>
          <p className="text-sm">NIT {o.nit ?? pendiente}</p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-suave">Proyecto</p>
          <p className="mt-1 text-lg font-bold">{p.nombre}</p>
          <p className="text-sm">{[p.codigo, p.centro_costo && `centro de costo ${p.centro_costo}`].filter(Boolean).join(" · ")}</p>
          <p className="text-sm text-suave">{[p.lugar, p.ciudad].filter(Boolean).join(", ")}{p.fecha_inicio ? ` · ${rango(p.fecha_inicio, p.fecha_fin)}` : ""}</p>
        </div>
      </div>

      <div className="px-10">
        <table className="tabla">
          <thead><tr><th>Descripción</th><th className="num">Cant.</th><th className="num">Días</th><th className="num">Valor unitario</th><th className="num">Total</th></tr></thead>
          <tbody>
            {items.map((i) => (
              <tr key={i.id}>
                <td>{i.descripcion}</td>
                <td className="num">{Number(i.cantidad)}</td>
                <td className="num">{Number(i.dias)}</td>
                <td className="num">{cop(+i.valor_unitario)}</td>
                <td className="num font-semibold">{cop(+i.valor_total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-4 flex justify-end">
          <div className="w-72 rounded-xl bg-primario/8 px-5 py-4">
            <div className="flex items-baseline justify-between"><span className="text-sm font-semibold">Total antes de IVA</span><span className="cifra text-xl text-primario">{cop(total)}</span></div>
            <p className="mt-1 text-xs text-suave">El IVA y las retenciones se liquidan en la factura.</p>
          </div>
        </div>
      </div>

      <div className="grid gap-6 px-10 py-8 sm:grid-cols-[1fr_16rem]">
        <div className="text-sm leading-relaxed">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-suave">Condiciones</p>
          {cfg.oc_condiciones ? <p className="mt-1 whitespace-pre-wrap">{cfg.oc_condiciones}</p> : <p className="mt-1">{pendiente}: se definen en Configuración del sistema.</p>}
          <p className="mt-2">La factura debe citar el número de esta orden y el nombre del proyecto.</p>
          {o.notas && <p className="mt-2 whitespace-pre-wrap">{o.notas}</p>}
        </div>
        <div className="self-end border-t border-texto/40 pt-2 text-sm">
          <p className="font-semibold">{emisor ?? " "}</p>
          <p className="text-xs text-suave">Aprobó por Gaspar Experiential</p>
        </div>
      </div>

      <div className="flex justify-end border-t border-borde px-10 py-4 print:hidden">
        <Imprimir />
      </div>
    </main>
  );
}
