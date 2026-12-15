import Estado from "@/components/estado";
import { notFound } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { puede, usuarioActual } from "@/lib/supabase/server";
import { resumen } from "@/lib/presupuesto";
import { categorias } from "@/lib/datos";
import { cop, fecha, pct } from "@/lib/formato";
import type { Ficha } from "@/lib/ficha";
import Entrevista from "./entrevista";
import Acciones from "./acciones";
import Presupuesto from "./presupuesto";
import Costos from "./costos";

export default async function Proyecto({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const u = (await usuarioActual())!;
  const sb = supabaseAdmin();
  const { data: p } = await sb.from("proyecto").select("*, cliente(nombre, nit, tipo), comercial:usuario!proyecto_comercial_id_fkey(nombre), productor:usuario!proyecto_productor_id_fkey(nombre)").eq("id", id).maybeSingle();
  if (!p) notFound();
  const propuestaUrl = p.propuesta_path ? `/api/archivo?bucket=propuestas&ruta=${encodeURIComponent(p.propuesta_path)}` : null;

  if (p.estado === "borrador") {
    return (
      <main className="flex flex-col gap-4">
        <header>
          <p className="text-sm text-suave">Nueva propuesta · entrevista con la IA</p>
          <h1 className="titulo text-2xl">{p.nombre}</h1>
        </header>
        <Entrevista id={id} inicial={p.entrevista} fichaInicial={p.ficha as Ficha} propuestaUrl={propuestaUrl} />
      </main>
    );
  }

  const [{ data: partidas }, { data: costos }, { data: eventos }, cats] = await Promise.all([
    sb.from("partida").select("*").eq("proyecto_id", id).order("orden"),
    sb.from("costo").select("*, registrador:usuario!costo_registrado_por_fkey(nombre)").eq("proyecto_id", id).order("creado_en", { ascending: false }),
    sb.from("evento_proyecto").select("id, texto, creado_en, usuario(nombre)").eq("proyecto_id", id).order("id", { ascending: false }).limit(30),
    categorias(),
  ]);
  const pp = (partidas ?? []).map((x) => ({ ...x, cantidad: +x.cantidad, dias: +x.dias, valor_unitario: +x.valor_unitario, costo_unitario: +x.costo_unitario }));
  const cc = (costos ?? []).map((x) => ({ ...x, valor: +x.valor }));
  const r = resumen(pp, cc, +p.gestion_pct, +p.iva_pct);
  const verDinero = puede(u, "verPresupuesto");
  const editable = puede(u, "editarPresupuesto") && !["cerrado", "perdido"].includes(p.estado);
  const cliente = p.cliente as { nombre: string; nit: string | null; tipo: string | null } | null;

  const tarjetas = [
    { t: "Valor a facturar (sin IVA)", v: cop(r.subtotalSinIva), d: `Total con IVA ${cop(r.total)}` },
    { t: "Costo presupuestado", v: cop(r.costoPresupuestado), d: r.costoPresupuestado ? `Margen ${pct(r.margenPresupuestado)}` : "Faltan los costos del presupuesto" },
    { t: "Costo real aprobado", v: cop(r.costoReal), d: r.costoPendiente ? `${cop(r.costoPendiente)} por revisar` : `Ejecución ${pct(r.ejecucion)}` },
    { t: "Rentabilidad real", v: r.costoReal ? pct(r.margenReal) : "—", d: r.costoReal ? `Ingreso neto ${cop(r.utilidadReal)}` : "Sin costos aprobados" },
  ];

  return (
    <main className="flex flex-col gap-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-suave">{p.codigo ?? "Sin código"} · {p.centro_costo ? `Centro de costo ${p.centro_costo}` : "Sin centro de costo"}</p>
          <h1 className="titulo text-2xl">{p.nombre}</h1>
          <p className="text-suave">{cliente?.nombre ?? "Sin cliente"} · <Estado estado={p.estado} /></p>
        </div>
        <Acciones
          id={id}
          estado={p.estado}
          codigo={p.codigo}
          centroCosto={p.centro_costo}
          puedeAprobar={puede(u, "aprobarProyecto")}
          puedeCambiar={puede(u, "cambiarEstado")}
        />
      </header>

      {verDinero && (
        <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {tarjetas.map((k, i) => (
            <div key={k.t} className="tarjeta border-t-4 p-4" style={{ borderTopColor: ["var(--color-primario)", "var(--color-azul)", "var(--color-verde)", "var(--color-oscuro)"][i] }}>
              <p className="text-xs font-semibold uppercase tracking-wide text-suave">{k.t}</p>
              <p className="mt-1 text-xl font-bold">{k.v}</p>
              <p className="text-sm text-suave">{k.d}</p>
            </div>
          ))}
        </section>
      )}

      <section className="tarjeta grid gap-x-6 gap-y-2 p-4 text-sm md:grid-cols-3">
        <Dato t="Fechas" v={`${fecha(p.fecha_inicio)}${p.fecha_fin && p.fecha_fin !== p.fecha_inicio ? ` – ${fecha(p.fecha_fin)}` : ""}`} />
        <Dato t="Ciudad y lugar" v={[p.ciudad, p.lugar].filter(Boolean).join(" · ") || "—"} />
        <Dato t="Contacto del cliente" v={p.contacto_cliente ?? "—"} />
        <Dato t="Condiciones de pago" v={p.condiciones_pago ?? "—"} />
        <Dato t="Comercial" v={(p.comercial as unknown as { nombre: string } | null)?.nombre ?? "—"} />
        <Dato t="Productor" v={(p.productor as unknown as { nombre: string } | null)?.nombre ?? "—"} />
        {p.notas && <div className="md:col-span-3"><Dato t="Notas" v={p.notas} /></div>}
        {propuestaUrl && <div><a href={propuestaUrl} target="_blank">Ver propuesta original</a></div>}
      </section>

      {verDinero && (
        <Presupuesto
          id={id}
          editable={editable}
          gestionPct={+p.gestion_pct}
          ivaPct={+p.iva_pct}
          partidasIniciales={pp}
          costos={cc.map((c) => ({ partida_id: c.partida_id, valor: c.valor, estado: c.estado }))}
          categorias={cats}
        />
      )}

      <Costos
        proyectoId={id}
        estado={p.estado}
        costos={cc.map((c) => ({
          id: c.id, origen: c.origen, estado: c.estado, fecha: c.fecha, proveedor: c.proveedor, nit: c.nit, documento: c.documento,
          concepto: c.concepto, valor: c.valor, partida_id: c.partida_id, categoria_id: c.categoria_id, soporte_path: c.soporte_path,
          motivo_rechazo: c.motivo_rechazo, exportado: !!c.exportacion_id, registrador: (c.registrador as unknown as { nombre: string } | null)?.nombre ?? null,
        }))}
        partidas={pp.map((x) => ({ id: x.id, nombre: `${x.seccion} · ${x.concepto}` }))}
        categorias={cats}
        puedeRevisar={puede(u, "revisarCostos")}
        puedeFactura={puede(u, "registrarFactura")}
      />

      <section className="tarjeta p-4">
        <h2 className="font-semibold">Bitácora</h2>
        <ul className="mt-2 space-y-1 text-sm">
          {(eventos ?? []).map((e) => (
            <li key={e.id}><span className="text-suave">{fecha(e.creado_en)}</span> · {e.texto}{(e.usuario as unknown as { nombre: string } | null)?.nombre ? ` (${(e.usuario as unknown as { nombre: string }).nombre})` : ""}</li>
          ))}
        </ul>
      </section>
    </main>
  );
}

function Dato({ t, v }: { t: string; v: string }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-suave">{t}</p>
      <p className="whitespace-pre-wrap">{v}</p>
    </div>
  );
}
