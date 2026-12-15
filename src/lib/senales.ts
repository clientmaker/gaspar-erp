// Reglas del agente nocturno: revisan cada proyecto y devuelven lo que hay que gestionar.
// Son deterministas; la IA solo redacta el resumen de la mañana a partir de ellas.
import { evaluarSobrecosto, type Tolerancia } from "./presupuesto.ts";

// Umbrales: vienen de la configuración del sistema (los define el gerente general).
export type Reglas = {
  tolerancia: Tolerancia;
  margenMinimo: number | null;
  diasEntrevista: number;
  diasPropuesta: number;
  diasEventoProximo: number;
  diasCierre: number;
  diasLegalizacion: number;
};

export const REGLAS_BASE: Reglas = {
  tolerancia: { pct: 0.05, valor: 0 },
  margenMinimo: null,
  diasEntrevista: 3,
  diasPropuesta: 15,
  diasEventoProximo: 7,
  diasCierre: 30,
  diasLegalizacion: 3,
};

export type PartidaRevision = { concepto: string; tope: number | null; costo: number; real: number; cotizado: boolean };

export type ProyectoRevision = {
  id: string;
  nombre: string;
  codigo: string | null;
  centro_costo: string | null;
  estado: "borrador" | "propuesta" | "aprobado" | "ejecutado" | "cerrado" | "perdido";
  fecha_inicio: string | null;
  fecha_fin: string | null;
  presentado_en: string | null;
  creado_en: string;
  actualizado_en: string;
  subtotalSinIva: number;
  costoPresupuestado: number;
  costoReal: number;
  margenPresupuestado: number;
  margenReal: number;
  partidas: number;
  pendientes: { valor: number; creado_en: string }[];
  costoAprobado?: number | null;           // tope total fijado al pasar a producción
  detallePartidas?: PartidaRevision[];
  ordenesPorFacturar?: { codigo: string; proveedor: string; saldo: number }[];
};

export type Senal = {
  tipo: string;
  gravedad: "alta" | "media" | "baja";
  proyecto_id: string;
  proyecto: string;
  texto: string;
};

const DIA = 86_400_000;
const dias = (desde: string, hoy: string) => Math.floor((Date.parse(`${hoy}T12:00:00Z`) - Date.parse(desde.length === 10 ? `${desde}T12:00:00Z` : desde)) / DIA);
const pesos = (v: number) => `$${Math.round(v).toLocaleString("es-CO")}`;
const porc = (v: number) => `${(v * 100).toFixed(1).replace(".", ",")} %`;

export function revisar(proyectos: ProyectoRevision[], hoy: string, reglas: Reglas = REGLAS_BASE): Senal[] {
  const R = reglas;
  const s: Senal[] = [];
  for (const p of proyectos) {
    const nombre = p.codigo ? `${p.codigo} ${p.nombre}` : p.nombre;
    const add = (tipo: string, gravedad: Senal["gravedad"], texto: string) => s.push({ tipo, gravedad, proyecto_id: p.id, proyecto: nombre, texto });

    if (p.estado === "borrador" && dias(p.actualizado_en, hoy) >= R.diasEntrevista) {
      add("entrevista_abandonada", "baja", `La entrevista de la propuesta lleva ${dias(p.actualizado_en, hoy)} días sin terminarse.`);
    }
    if (p.estado === "propuesta" && p.presentado_en && dias(p.presentado_en, hoy) >= R.diasPropuesta) {
      add("propuesta_sin_respuesta", "media", `La propuesta lleva ${dias(p.presentado_en, hoy)} días presentada sin respuesta del cliente.`);
    }
    if (p.estado === "aprobado") {
      if (!p.codigo || !p.centro_costo) add("sin_centro_costo", "alta", "Está aprobado y no tiene código de proyecto o centro de costo.");
      if (p.partidas === 0) add("sin_presupuesto", "alta", "Está aprobado y no tiene presupuesto cargado.");
      if (p.fecha_inicio) {
        const faltan = -dias(p.fecha_inicio, hoy);
        if (faltan >= 0 && faltan <= R.diasEventoProximo) add("evento_proximo", "media", faltan === 0 ? "El evento empieza hoy." : `El evento empieza en ${faltan} días.`);
      }
      if (p.fecha_fin && dias(p.fecha_fin, hoy) > 0) {
        add("evento_terminado", "media", `El evento terminó hace ${dias(p.fecha_fin, hoy)} días y el proyecto sigue en producción. Hay que pasarlo a por cerrar.`);
      }
    }
    if (p.estado === "ejecutado" && p.fecha_fin && dias(p.fecha_fin, hoy) > R.diasCierre) {
      add("cierre_atrasado", "alta", `Lleva ${dias(p.fecha_fin, hoy)} días por cerrar desde que terminó el evento.`);
    }
    if (p.estado === "propuesta" && R.margenMinimo !== null && p.costoPresupuestado > 0 && p.margenPresupuestado < R.margenMinimo) {
      add("margen_bajo_minimo", "media", `La propuesta tiene un margen de ${porc(p.margenPresupuestado)}, por debajo del mínimo de ${porc(R.margenMinimo)}.`);
    }
    const enProduccion = p.estado === "aprobado" || p.estado === "ejecutado";
    // Sobrecosto por partida contra su tope, con la tolerancia configurada.
    if (enProduccion) {
      for (const x of p.detallePartidas ?? []) {
        if (x.tope === null) continue;
        const r = evaluarSobrecosto(x.tope, x.real, R.tolerancia);
        if (r.requiereAprobacion) add("sobrecosto_partida", "alta", `«${x.concepto}» va en ${pesos(x.real)} contra un tope de ${pesos(x.tope)}: ${porc(r.pct)} por encima.`);
        else if (x.cotizado && x.real === 0) {
          const c = evaluarSobrecosto(x.tope, x.costo, R.tolerancia);
          if (c.requiereAprobacion) add("cotizacion_sobre_tope", "media", `La cotización de «${x.concepto}» (${pesos(x.costo)}) pasa su tope de ${pesos(x.tope)} en ${porc(c.pct)}.`);
        }
      }
    }
    const tope = p.costoAprobado ?? p.costoPresupuestado;
    if (enProduccion && tope > 0) {
      const r = evaluarSobrecosto(tope, p.costoReal, R.tolerancia);
      if (r.requiereAprobacion) {
        add("sobrecosto", "alta", `El costo real (${pesos(p.costoReal)}) pasa el ${p.costoAprobado ? "tope aprobado" : "costo presupuestado"} (${pesos(tope)}) en ${porc(r.pct)}.`);
      } else if (p.margenReal < p.margenPresupuestado - 0.05 && p.costoReal > 0) {
        add("margen_bajo", "media", `La rentabilidad real va en ${(p.margenReal * 100).toFixed(1)} % contra ${(p.margenPresupuestado * 100).toFixed(1)} % presupuestada.`);
      }
    }
    // Órdenes emitidas sin facturar completas cuando el evento ya terminó: hay que pedirle la factura al proveedor.
    if (enProduccion && p.fecha_fin && dias(p.fecha_fin, hoy) > 0) {
      const oc = (p.ordenesPorFacturar ?? []).filter((o) => o.saldo > 0);
      if (oc.length) {
        const total = oc.reduce((a, o) => a + o.saldo, 0);
        add("ordenes_sin_factura", "media", `El evento terminó y faltan facturas por ${pesos(total)} de ${oc.length === 1 ? `la orden ${oc[0].codigo} (${oc[0].proveedor})` : `${oc.length} órdenes de compra`}.`);
      }
    }
    const viejas = p.pendientes.filter((x) => dias(x.creado_en, hoy) >= R.diasLegalizacion);
    if (viejas.length > 0) {
      const total = viejas.reduce((a, x) => a + x.valor, 0);
      add("legalizaciones_pendientes", "media", `${viejas.length} legalizaciones por ${pesos(total)} llevan ${R.diasLegalizacion} días o más sin revisar.`);
    }
  }
  const orden = { alta: 0, media: 1, baja: 2 };
  return s.sort((a, b) => orden[a.gravedad] - orden[b.gravedad]);
}
