// Reglas del agente nocturno: revisan cada proyecto y devuelven lo que hay que gestionar.
// Son deterministas; la IA solo redacta el resumen de la mañana a partir de ellas.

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

export function revisar(proyectos: ProyectoRevision[], hoy: string): Senal[] {
  const s: Senal[] = [];
  for (const p of proyectos) {
    const nombre = p.codigo ? `${p.codigo} ${p.nombre}` : p.nombre;
    const add = (tipo: string, gravedad: Senal["gravedad"], texto: string) => s.push({ tipo, gravedad, proyecto_id: p.id, proyecto: nombre, texto });

    if (p.estado === "borrador" && dias(p.actualizado_en, hoy) >= 3) {
      add("entrevista_abandonada", "baja", `La entrevista de la propuesta lleva ${dias(p.actualizado_en, hoy)} días sin terminarse.`);
    }
    if (p.estado === "propuesta" && p.presentado_en && dias(p.presentado_en, hoy) >= 15) {
      add("propuesta_sin_respuesta", "media", `La propuesta lleva ${dias(p.presentado_en, hoy)} días presentada sin respuesta del cliente.`);
    }
    if (p.estado === "aprobado") {
      if (!p.codigo || !p.centro_costo) add("sin_centro_costo", "alta", "Está aprobado y no tiene código de proyecto o centro de costo en Siigo.");
      if (p.partidas === 0) add("sin_presupuesto", "alta", "Está aprobado y no tiene presupuesto cargado.");
      if (p.fecha_inicio) {
        const faltan = -dias(p.fecha_inicio, hoy);
        if (faltan >= 0 && faltan <= 7) add("evento_proximo", "media", faltan === 0 ? "El evento empieza hoy." : `El evento empieza en ${faltan} días.`);
      }
      if (p.fecha_fin && dias(p.fecha_fin, hoy) > 0) {
        add("evento_terminado", "media", `El evento terminó hace ${dias(p.fecha_fin, hoy)} días y el proyecto sigue en producción. Hay que pasarlo a por cerrar.`);
      }
    }
    if (p.estado === "ejecutado" && p.fecha_fin && dias(p.fecha_fin, hoy) > 30) {
      add("cierre_atrasado", "alta", `Lleva ${dias(p.fecha_fin, hoy)} días por cerrar desde que terminó el evento.`);
    }
    if ((p.estado === "aprobado" || p.estado === "ejecutado") && p.costoPresupuestado > 0) {
      if (p.costoReal > p.costoPresupuestado) {
        add("sobrecosto", "alta", `El costo real (${pesos(p.costoReal)}) supera el presupuestado (${pesos(p.costoPresupuestado)}).`);
      } else if (p.margenReal < p.margenPresupuestado - 0.05 && p.costoReal > 0) {
        add("margen_bajo", "media", `La rentabilidad real va en ${(p.margenReal * 100).toFixed(1)} % contra ${(p.margenPresupuestado * 100).toFixed(1)} % presupuestada.`);
      }
    }
    const viejas = p.pendientes.filter((x) => dias(x.creado_en, hoy) >= 3);
    if (viejas.length > 0) {
      const total = viejas.reduce((a, x) => a + x.valor, 0);
      add("legalizaciones_pendientes", "media", `${viejas.length} legalizaciones por ${pesos(total)} llevan 3 días o más sin revisar.`);
    }
  }
  const orden = { alta: 0, media: 1, baja: 2 };
  return s.sort((a, b) => orden[a.gravedad] - orden[b.gravedad]);
}
