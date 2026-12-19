import Link from "next/link";
import { nombresProveedores } from "@/lib/terceros";
import { notFound } from "next/navigation";
import { Banknote, BarChart3, Calculator, Check, ClipboardCheck, FileText, HandCoins, Receipt, ShoppingCart, TrendingUp, Wallet } from "lucide-react";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { puede, usuarioActual } from "@/lib/supabase/server";
import { resumen, totalCosto } from "@/lib/presupuesto";
import { categorias } from "@/lib/datos";
import { cop, fecha, pct, rango } from "@/lib/formato";
import type { Ficha } from "@/lib/ficha";
import Estado from "@/components/estado";
import { Encabezado, Indicador, Seccion } from "@/components/ui";
import Entrevista from "./entrevista";
import Acciones from "./acciones";
import Comision from "./comision";
import { comisionProyecto } from "@/lib/comision";
import { decideComoSocio, quienDecide } from "@/lib/socio";
import Presupuesto from "./presupuesto";
import Ordenes from "./ordenes";
import { ordenes, provisionVigente } from "@/lib/ordenes";
import { configSistema, tolerancia } from "@/lib/config";
import { avisosTope } from "@/lib/sobrecosto";
import Costos from "./costos";
import Facturacion from "./facturacion";
import Cierre from "./cierre";
import Resultados from "./resultados";
import { env } from "@/lib/env";
import EncuestaProyecto from "./encuesta";
import { enlaceEncuesta, prepararEncuesta } from "@/lib/encuestas";
import { datosCierre } from "@/lib/cierre-datos";
import { horasProyecto } from "@/lib/horas";
import { facturasCliente } from "@/lib/facturas";
import { ingresos, pyg } from "@/lib/ingresos";
import { hoyBogota } from "@/lib/formato";

const ETAPAS = [
  { estado: "propuesta", texto: "Propuesta" },
  { estado: "aprobado", texto: "Producción" },
  { estado: "ejecutado", texto: "Por cerrar" },
  { estado: "cerrado", texto: "Cerrado" },
];

export default async function Proyecto({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const { id } = await params;
  const { tab } = await searchParams;
  const u = (await usuarioActual())!;
  const sb = supabaseAdmin();
  // Todo lo que no depende de otra consulta sale en una sola ronda.
  const [{ data: p }, { data: partidas }, { data: costos }, { data: eventos }, cats, { data: cotizaciones }, cfg, ocs, facturas, horasP] = await Promise.all([
    sb.from("proyecto").select("*, cliente(nombre, nit, tipo, socio:socio_id(id, nombre)), comercial:usuario!proyecto_comercial_id_fkey(nombre), productor:usuario!proyecto_productor_id_fkey(nombre)").eq("id", id).maybeSingle(),
    sb.from("partida").select("*").eq("proyecto_id", id).order("orden"),
    sb.from("costo").select("*, registrador:usuario!costo_registrado_por_fkey(nombre), autorizo:usuario!costo_autorizado_por_fkey(nombre)").eq("proyecto_id", id).order("creado_en", { ascending: false }),
    sb.from("evento_proyecto").select("id, texto, creado_en, usuario(nombre)").eq("proyecto_id", id).order("id", { ascending: false }).limit(50),
    categorias(),
    sb.from("cotizacion").select("id, proveedor, archivo_path").eq("proyecto_id", id),
    configSistema(),
    ordenes({ proyectoId: id }),
    facturasCliente({ proyectoId: id }),
    horasProyecto(id),
  ]);
  if (!p) notFound();
  const propuestaUrl = p.propuesta_path ? `/api/archivo?bucket=propuestas&ruta=${encodeURIComponent(p.propuesta_path)}` : null;
  const cliente = p.cliente as unknown as { nombre: string; nit: string | null; tipo: string | null } | null;
  const ruta = [{ texto: "Proyectos", href: "/panel/proyectos" }, { texto: p.codigo ?? (p.estado === "borrador" ? "Nueva propuesta" : "Sin código") }];

  if (p.estado === "borrador") {
    return (
      <main className="entrada flex flex-col gap-6">
        <Encabezado ruta={ruta} titulo={p.nombre} detalle={<span className="flex items-center gap-2"><Estado estado="borrador" /> La IA está completando la ficha con el ejecutivo de cuenta</span>} />
        <Entrevista id={id} inicial={p.entrevista} fichaInicial={p.ficha as Ficha} propuestaUrl={propuestaUrl} />
      </main>
    );
  }

  const avisos = await avisosTope((costos ?? []).filter((c) => c.estado === "pendiente").map((c) => ({ id: c.id, proyecto_id: id, partida_id: c.partida_id, valor: +c.valor })));
  const enOrden = new Set(ocs.filter((o) => o.estado !== "anulada").flatMap((o) => o.items.map((i) => i.partida_id)));
  const pp = (partidas ?? []).map((x) => ({ ...x, cantidad: +x.cantidad, dias: +x.dias, valor_unitario: +x.valor_unitario, costo_unitario: +x.costo_unitario, tope_costo: x.tope_costo === null ? null : +x.tope_costo }));
  const cc = (costos ?? []).map((x) => ({ ...x, valor: +x.valor }));
  const sinOrden = ocs.length ? pp.filter((x) => totalCosto(x) > 0 && !enOrden.has(x.id)).map((x) => x.concepto) : [];
  const r = resumen(pp, cc, +p.gestion_pct, +p.iva_pct);
  const com = comisionProyecto(p, pp, cc, r.subtotalSinIva, r.costoReal);
  const utilidadReal = r.utilidadReal - com.valor;
  const verDinero = puede(u, "verPresupuesto");
  const editable = puede(u, "editarPresupuesto") && !["cerrado", "perdido"].includes(p.estado);
  const pendientes = cc.filter((c) => c.estado === "pendiente").length;
  const hoy = hoyBogota();
  const ing = ingresos(r.subtotalSinIva, facturas, hoy);
  const provisiones = ocs.reduce((s, o) => s + provisionVigente(o), 0);
  const g = pyg({ venta: r.subtotalSinIva, facturado: ing.facturado, costoReal: r.costoReal, provisiones, costoEquipo: horasP.costo, comision: com.valor });
  const facturable = ["aprobado", "ejecutado", "cerrado"].includes(p.estado);

  const pestanas = [
    { clave: "resumen", texto: "Resumen", icono: FileText },
    ...(verDinero ? [{ clave: "presupuesto", texto: "Presupuesto", icono: Calculator, contador: pp.length }] : []),
    ...(verDinero && p.estado !== "propuesta" ? [{ clave: "ordenes", texto: "Órdenes de compra", icono: ShoppingCart, contador: ocs.filter((o) => o.estado === "borrador").length || undefined }] : []),
    { clave: "costos", texto: "Costos reales", icono: Receipt, contador: pendientes || undefined },
    ...(verDinero && facturable ? [{ clave: "facturacion", texto: "Facturación", icono: HandCoins, contador: facturas.filter((f) => f.estado === "solicitada").length || undefined }] : []),
    ...(facturable ? [{ clave: "resultados", texto: "Resultados", icono: BarChart3 }] : []),
    ...(verDinero && ["ejecutado", "cerrado"].includes(p.estado) ? [{ clave: "cierre", texto: "Cierre", icono: ClipboardCheck }] : []),
    { clave: "bitacora", texto: "Bitácora", icono: Wallet },
  ];
  const activa = pestanas.find((x) => x.clave === tab)?.clave ?? "resumen";
  const socioCliente = ((p.cliente as unknown as { socio: { id: string; nombre: string } | null } | null)?.socio) ?? null;
  const socio = { aprobada: !!p.socio_aprobo_en, quien: quienDecide(socioCliente), puedo: decideComoSocio(u!, socioCliente) };
  const iEtapa = ETAPAS.findIndex((e) => e.estado === p.estado);

  return (
    <main className="entrada flex flex-col gap-6">
      <Encabezado
        ruta={ruta}
        titulo={p.nombre}
        detalle={<span className="flex flex-wrap items-center gap-2"><Estado estado={p.estado} /> {cliente?.nombre ?? "Sin cliente"} · {rango(p.fecha_inicio, p.fecha_fin)}</span>}
        acciones={<Acciones modo="botones" id={id} estado={p.estado} codigo={p.codigo} centroCosto={p.centro_costo} puedeAprobar={puede(u, "aprobarProyecto")} puedeCambiar={puede(u, "cambiarEstado")} socio={socio} />}
      />

      {p.estado === "propuesta" && !socio.aprobada && (
        <p role="status" className="rounded-xl bg-alerta/10 px-4 py-3 text-sm text-alerta">
          <b>Pendiente de aprobación.</b> Antes de enviarla al cliente, la aprueba {socio.quien}. Al aprobar, el sistema revisa el margen contra el mínimo y el tope que pide validación.
        </p>
      )}

      {p.estado !== "perdido" && (
        <ol className="tarjeta flex items-center gap-2 overflow-x-auto px-5 py-4">
          {ETAPAS.map((e, i) => {
            const hecho = i < iEtapa, actual = i === iEtapa;
            return (
              <li key={e.estado} className="flex min-w-fit flex-1 items-center gap-2">
                <span className={`grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold ${hecho ? "bg-primario text-white" : actual ? "bg-primario/15 text-primario ring-2 ring-primario" : "bg-superficie-2 text-suave"}`}>
                  {hecho ? <Check className="size-4" /> : i + 1}
                </span>
                <span className={`text-sm ${actual ? "font-bold text-texto" : hecho ? "text-texto" : "text-suave"}`}>{e.texto}</span>
                {i < ETAPAS.length - 1 && <span className={`mx-2 h-px flex-1 ${hecho ? "bg-primario" : "bg-borde"}`} />}
              </li>
            );
          })}
        </ol>
      )}

      <nav className="pestanas">
        {pestanas.map((x) => (
          <Link key={x.clave} href={`?tab=${x.clave}`} aria-current={x.clave === activa ? "page" : undefined}>
            <x.icono className="size-4" /> {x.texto} {"contador" in x && x.contador ? <span className="contador">{x.contador}</span> : null}
          </Link>
        ))}
      </nav>

      {activa === "resumen" && (
        <div className="flex flex-col gap-6">
          {verDinero && (
            <section className="grid grid-cols-2 gap-4 xl:grid-cols-4">
              <Indicador icono={Banknote} tono="morado" titulo="Valor a facturar (sin IVA)" valor={cop(r.subtotalSinIva)} detalle={`Total con IVA ${cop(r.total)}`} />
              <Indicador icono={Calculator} tono="azul" titulo="Costo presupuestado" valor={cop(r.costoPresupuestado)} detalle={r.costoPresupuestado ? `Margen ${pct(r.margenPresupuestado)}` : "Faltan los costos del presupuesto"} />
              <Indicador icono={Receipt} tono="verde" titulo="Costo real aprobado" valor={cop(r.costoReal)} detalle={r.costoPendiente ? `${cop(r.costoPendiente)} por revisar` : r.costoPresupuestado ? `Ejecución ${pct(r.ejecucion)}` : undefined} />
              <Indicador icono={TrendingUp} tono="oscuro" titulo={p.estado === "aprobado" ? "Margen a la fecha" : "Rentabilidad real"} valor={r.costoReal ? pct(r.subtotalSinIva ? utilidadReal / r.subtotalSinIva : 0) : "—"} detalle={r.costoReal ? `Ingreso neto ${cop(utilidadReal)}${com.valor ? ", después de la comisión" : ""}` : "Sin costos aprobados"} />
            </section>
          )}
          <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
            <Seccion titulo="Ficha del proyecto" acciones={propuestaUrl && <a href={propuestaUrl} target="_blank" className="btn btn-secundario no-underline"><FileText className="ico" /> Propuesta original</a>}>
              <dl className="grid gap-x-8 gap-y-5 text-sm md:grid-cols-2">
                <Dato t="Cliente" v={[cliente?.nombre, cliente?.tipo].filter(Boolean).join(" · ") || "—"} />
                <Dato t="Contacto del cliente" v={p.contacto_cliente ?? "—"} />
                <Dato t="Ciudad y lugar" v={[p.ciudad, p.lugar].filter(Boolean).join(" · ") || "—"} />
                <Dato t="Fechas" v={rango(p.fecha_inicio, p.fecha_fin)} />
                <Dato t="Ejecutivo de cuenta" v={(p.comercial as unknown as { nombre: string } | null)?.nombre ?? "—"} />
                <Dato t="Productor" v={(p.productor as unknown as { nombre: string } | null)?.nombre ?? "—"} />
                <Dato ancho t="Condiciones de pago" v={p.condiciones_pago ?? "—"} />
                {p.notas && <Dato ancho t="Notas" v={p.notas} />}
              </dl>
            </Seccion>
            <Seccion titulo="Datos contables" detalle="Los asigna Controlling al aprobar el proyecto">
              <Acciones modo="codigo" id={id} estado={p.estado} codigo={p.codigo} centroCosto={p.centro_costo} puedeAprobar={puede(u, "aprobarProyecto")} puedeCambiar={puede(u, "cambiarEstado")} />
            </Seccion>
          </div>
          {verDinero && (
            <Comision
              id={id}
              edita={puede(u, "aprobarProyecto") && p.estado !== "cerrado"}
              activa={com.activa} pct={com.pct} base={com.base} valor={com.valor}
              partidas={pp.map((x) => ({ id: x.id, concepto: x.concepto, seccion: x.seccion, excluida: !!x.excluir_comision }))}
            />
          )}
        </div>
      )}

      {activa === "presupuesto" && verDinero && (
        <Presupuesto
          key={pp.map((x) => `${x.id}${x.costo_unitario}${x.fuente_costo}${x.proveedor}`).join("|")}
          id={id}
          editable={editable}
          gestionPct={+p.gestion_pct}
          ivaPct={+p.iva_pct}
          partidasIniciales={pp}
          costos={cc.map((c) => ({ partida_id: c.partida_id, valor: c.valor, estado: c.estado }))}
          categorias={cats}
          cotizaciones={Object.fromEntries((cotizaciones ?? []).map((c) => [c.id, { proveedor: c.proveedor, url: `/api/archivo?bucket=propuestas&ruta=${encodeURIComponent(c.archivo_path)}` }]))}
          tolerancia={tolerancia(cfg)}
          margenMinimo={cfg.margen_minimo}
          puedeCotizar={editable}
          fijado={p.costo_aprobado !== null}
          proveedores={(await nombresProveedores()).flatMap((x) => [x.nombre_comercial, x.razon_social]).filter((x): x is string => !!x)}
        />
      )}

      {activa === "ordenes" && verDinero && (
        <Ordenes proyectoId={id} enProduccion={["aprobado", "ejecutado"].includes(p.estado)} ordenes={ocs} puedeGestionar={puede(u, "aprobarProyecto")} sinOrden={sinOrden} />
      )}

      {activa === "resultados" && (await (async () => {
        const { data: ind } = await sb.from("indicador_evento").select("id, nombre, valor, meta, unidad, fuente").eq("proyecto_id", id).order("orden");
        const edita = puede(u, "registrarResultados") && p.estado !== "cerrado";
        return (
          <Resultados id={id} edita={edita} token={edita ? p.token_resultados : null} urlApi={`${env.appUrl}/api/resultados`}
            inicial={(ind ?? []).map((x) => ({ ...x, valor: +x.valor, meta: x.meta === null ? null : +x.meta }))} />
        );
      })())}

      {activa === "cierre" && verDinero && (await (async () => {
        const d = await datosCierre(id);
        if (!d) return null;
        const foto = d.resultado as null | Record<string, number>;
        const pg = foto && p.estado === "cerrado"
          ? { ingresos: foto.ingresos, costoReal: foto.costoReal, provisiones: foto.provisiones, comision: foto.comision ?? 0, liberado: foto.liberado, utilidad: foto.utilidad, margen: foto.margen, margenAprobado: d.margenAprobado, facturado: foto.facturado, cartera: d.ing.cartera, porFacturar: d.ing.porFacturar, horas: foto.horas ?? 0, costoEquipo: foto.costoEquipo ?? 0, utilidadDespuesEquipo: foto.utilidadDespuesEquipo ?? foto.utilidad }
          : { ingresos: d.g.ingresos, costoReal: d.g.costoReal, provisiones: d.g.provisiones, comision: d.g.comision, liberado: d.liberado, utilidad: d.g.utilidad, margen: d.g.margen, margenAprobado: d.margenAprobado, facturado: d.ing.facturado, cartera: d.ing.cartera, porFacturar: d.ing.porFacturar, horas: d.horas, costoEquipo: d.g.costoEquipo, utilidadDespuesEquipo: d.g.utilidadDespuesEquipo };
        const control = puede(u, "aprobarProyecto");
        if (p.estado === "cerrado" && control) await prepararEncuesta(id, u.id);
        const { data: enc } = await sb.from("encuesta").select("token, nombre, correo, enviada_en, respondida_en, nota, calidad, servicio, comentario").eq("proyecto_id", id).maybeSingle();
        return (
          <div className="flex flex-col gap-6">
          {p.estado === "cerrado" && <EncuestaProyecto id={id} puede={control} encuesta={enc ? { ...enc, enlace: enlaceEncuesta(enc.token) } : null} />}
          <Cierre
            id={id}
            estado={p.estado}
            notas={d.notas}
            aprobaciones={d.aprobaciones}
            requeridas={d.requeridas}
            puedoAprobar={d.requeridas.filter((r) => control || (r === "comercial" && u.id === d.comercialId) || (r === "productor" && u.id === d.productorId))}
            esController={control}
            ordenes={d.ordenesConSaldo.map((o) => ({ id: o.id, codigo: o.codigo, proveedor: o.proveedor, saldo: o.cruce.saldo, valor: o.cruce.valor, facturado: o.cruce.facturado, decision: o.cierre_decision, nota: o.cierre_nota }))}
            bloqueos={d.revision.bloqueos}
            verificacion={{ ocsRecibidas: d.ocsRecibidas, provisionesCruzadas: d.provisionesCruzadas, pantallazo: d.pantallazo, provisiones: d.provisiones }}
            advertencias={d.revision.advertencias}
            pg={pg}
            cerradoEn={p.estado === "cerrado" ? d.cerradoEn : null}
          />
          </div>
        );
      })())}

      {activa === "facturacion" && verDinero && (
        <Facturacion
          id={id}
          facturas={facturas}
          ing={ing}
          g={g}
          hoy={hoy}
          factura={puede(u, "facturarCliente")}
          solicita={puede(u, "solicitarFactura") && p.estado !== "cerrado"}
          condiciones={p.condiciones_pago}
          anticipoPct={p.anticipo_pct === null ? null : +p.anticipo_pct}
        />
      )}

      {activa === "costos" && (
        <Costos
          proyectoId={id}
          estado={p.estado}
          costos={cc.map((c) => ({
            id: c.id, origen: c.origen, estado: c.estado, fecha: c.fecha, proveedor: c.proveedor, nit: c.nit, documento: c.documento,
            concepto: c.concepto, valor: c.valor, partida_id: c.partida_id, categoria_id: c.categoria_id, soporte_path: c.soporte_path,
            motivo_rechazo: c.motivo_rechazo, exportado: !!c.exportacion_id, registrador: (c.registrador as unknown as { nombre: string } | null)?.nombre ?? null,
            aviso: avisos.get(c.id) ?? null, cargo: c.cargo,
            tarjeta: c.origen === "tarjeta" ? [c.tarjeta_titular && `tarjeta de ${c.tarjeta_titular}`, (c.autorizo as unknown as { nombre: string } | null)?.nombre && `autorizó ${(c.autorizo as unknown as { nombre: string }).nombre}`].filter(Boolean).join(", ") || null : null,
          }))}
          partidas={pp.map((x) => ({ id: x.id, nombre: `${x.seccion} · ${x.concepto}` }))}
          categorias={cats}
          puedeRevisar={puede(u, "revisarCostos")}
          puedeFactura={puede(u, "registrarFactura")}
        />
      )}

      {activa === "bitacora" && (
        <Seccion titulo="Bitácora" detalle="Movimientos del proyecto, del más reciente al más antiguo">
          <ol className="relative ml-2 border-l border-borde">
            {(eventos ?? []).map((e) => (
              <li key={e.id} className="relative pb-5 pl-6 last:pb-0">
                <span className="absolute -left-[5px] top-1.5 size-2.5 rounded-full bg-primario ring-4 ring-white" />
                <p className="text-sm">{e.texto}</p>
                <p className="text-xs text-suave">{fecha(e.creado_en)}{(e.usuario as unknown as { nombre: string } | null)?.nombre ? ` · ${(e.usuario as unknown as { nombre: string }).nombre}` : ""}</p>
              </li>
            ))}
          </ol>
        </Seccion>
      )}
    </main>
  );
}

function Dato({ t, v, ancho }: { t: string; v: string; ancho?: boolean }) {
  return (
    <div className={ancho ? "md:col-span-2" : undefined}>
      <dt className="text-xs font-semibold text-suave">{t}</dt>
      <dd className="mt-1 whitespace-pre-wrap leading-relaxed">{v}</dd>
    </div>
  );
}
