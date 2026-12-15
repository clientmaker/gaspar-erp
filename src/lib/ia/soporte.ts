import "server-only";
import { env } from "@/lib/env";
import { contenidoArchivo, pedirJson } from "@/lib/ia/llamar";

export type LecturaSoporte = {
  proveedor: string | null;
  nit: string | null;
  fecha: string | null;      // YYYY-MM-DD
  documento: string | null;  // número de factura o recibo
  valor: number | null;      // total pagado en COP
  concepto: string | null;
  categoria: string | null;  // una de las categorías de proveedor de Gaspar
};

// Lee la foto de una factura, recibo o tiquete para prellenar la legalización.
export async function leerSoporte(foto: { nombre: string; tipo: string; datos: Buffer }, categorias: string[]): Promise<LecturaSoporte> {
  const t = { type: ["string", "null"] };
  return pedirJson<LecturaSoporte>({
    canal: "soporte",
    modelo: env.modeloChat,
    instrucciones: `Lees soportes de gastos (facturas, recibos, tiquetes) de Colombia para legalizarlos.
Extrae solo lo que se lea en el documento; si algo no se lee, null. El valor es el total pagado en pesos, como número.
La fecha en YYYY-MM-DD. El concepto, en pocas palabras (ej. "Taxi aeropuerto", "Almuerzo staff").
La categoría debe ser exactamente una de: ${categorias.join(", ")}.`,
    contenido: [contenidoArchivo(foto.nombre, foto.tipo, foto.datos)],
    nombreEsquema: "lectura_soporte",
    esquema: {
      type: "object",
      additionalProperties: false,
      required: ["proveedor", "nit", "fecha", "documento", "valor", "concepto", "categoria"],
      properties: {
        proveedor: t, nit: t, fecha: t, documento: t, valor: { type: ["number", "null"] }, concepto: t,
        categoria: { type: ["string", "null"], enum: [...categorias, null] },
      },
    },
  });
}
