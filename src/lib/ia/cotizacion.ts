import "server-only";
import { env } from "@/lib/env";
import { contenidoArchivo, pedirJson } from "@/lib/ia/llamar";

export type ItemCotizacion = {
  descripcion: string;
  valor_total: number;        // antes de IVA, en COP
  partida_id: string | null;  // partida del presupuesto a la que corresponde, si la hay
};

export type LecturaCotizacion = {
  proveedor: string | null;
  nit: string | null;
  documento: string | null;
  fecha: string | null;       // YYYY-MM-DD
  total: number | null;       // antes de IVA
  items: ItemCotizacion[];
};

// Lee la cotización de un proveedor y propone a qué partida del presupuesto va cada ítem.
export async function leerCotizacion(
  archivo: { nombre: string; tipo: string; datos: Buffer },
  partidas: { id: string; seccion: string; concepto: string; descripcion: string | null }[],
  proyectoId: string,
): Promise<LecturaCotizacion> {
  const t = { type: ["string", "null"] };
  const lista = partidas.map((p) => `${p.id} | ${p.seccion} | ${p.concepto}${p.descripcion ? ` | ${p.descripcion}` : ""}`).join("\n");
  const r = await pedirJson<LecturaCotizacion>({
    canal: "cotizacion",
    modelo: env.modeloChat,
    proyectoId,
    instrucciones: `Lees cotizaciones de proveedores de una agencia de eventos en Colombia.
Extrae solo lo que se lea en el documento; si algo no se lee, null. Valores en pesos, como número, ANTES de IVA.
Cada ítem es una línea cotizada con su valor total (cantidad × días × unitario si el documento lo desglosa).
Si varios ítems corresponden a la misma partida, déjalos separados con el mismo partida_id.
partida_id: el id de la partida del presupuesto a la que corresponde el ítem, o null si ninguna encaja con claridad. No inventes ids.
Partidas del presupuesto (id | sección | concepto | descripción):
${lista || "(sin partidas)"}`,
    contenido: [contenidoArchivo(archivo.nombre, archivo.tipo, archivo.datos)],
    nombreEsquema: "lectura_cotizacion",
    esquema: {
      type: "object",
      additionalProperties: false,
      required: ["proveedor", "nit", "documento", "fecha", "total", "items"],
      properties: {
        proveedor: t, nit: t, documento: t, fecha: t, total: { type: ["number", "null"] },
        items: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            required: ["descripcion", "valor_total", "partida_id"],
            properties: { descripcion: { type: "string" }, valor_total: { type: "number" }, partida_id: t },
          },
        },
      },
    },
  });
  const ids = new Set(partidas.map((p) => p.id));
  return { ...r, items: r.items.map((i) => ({ ...i, partida_id: i.partida_id && ids.has(i.partida_id) ? i.partida_id : null })) };
}
