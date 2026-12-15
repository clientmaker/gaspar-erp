import "server-only";
import { env } from "@/lib/env";
import { asegurarFaltantes, CAMPOS, faltantes, unirFicha, type Ficha } from "@/lib/ficha";
import { contenidoArchivo, pedirJson } from "@/lib/ia/llamar";

const txt = { type: ["string", "null"] };
const num = { type: ["number", "null"] };

const ESQUEMA_FICHA = {
  type: "object",
  additionalProperties: false,
  required: [...CAMPOS.map((c) => c.clave), "partidas"],
  properties: {
    cliente: txt, nit_cliente: txt, tipo_cliente: txt, nombre_proyecto: txt, ciudad: txt, lugar: txt,
    fecha_inicio: { ...txt, description: "YYYY-MM-DD" }, fecha_fin: { ...txt, description: "YYYY-MM-DD" },
    contacto_cliente: txt, valor_sin_iva: num, condiciones_pago: txt, anticipo_pct: num, entregables: txt, observaciones: txt,
    partidas: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["seccion", "concepto", "descripcion", "cantidad", "dias", "valor_unitario"],
        properties: {
          seccion: { type: "string" }, concepto: { type: "string" }, descripcion: txt,
          cantidad: { type: "number" }, dias: { type: "number" }, valor_unitario: { type: "number" },
        },
      },
    },
  },
};

const CONTEXTO = `Trabajas para Gaspar Experiential, agencia colombiana de eventos y experiencias de marca.
Cada proyecto nace de una propuesta comercial. Para hacerle seguimiento, Gaspar necesita esta ficha:
${CAMPOS.map((c) => `- ${c.clave}: ${c.etiqueta}${c.indispensable ? " (indispensable)" : ""}`).join("\n")}
- partidas: los ítems cotizados al cliente (sección, concepto, descripción, cantidad, días, valor unitario en COP sin IVA).
Valores en pesos colombianos, sin IVA. Fechas en formato YYYY-MM-DD. Si un dato no está, déjalo en null: nunca lo inventes ni lo supongas.`;

export async function analizarPropuesta(archivo: { nombre: string; tipo: string; datos: Buffer }, proyectoId: string) {
  const extraida = await pedirJson<Ficha>({
    canal: "propuesta",
    modelo: env.modeloAnalisis,
    instrucciones: `${CONTEXTO}\nLee la propuesta adjunta y llena la ficha con lo que diga explícitamente.`,
    contenido: [{ type: "input_text", text: `Propuesta: ${archivo.nombre}` }, contenidoArchivo(archivo.nombre, archivo.tipo, archivo.datos)],
    nombreEsquema: "ficha_proyecto",
    esquema: ESQUEMA_FICHA,
    proyectoId,
  });
  return unirFicha({} as Ficha, extraida);
}

type Turno = { rol: "ia" | "comercial"; texto: string };

const ESQUEMA_TURNO = {
  type: "object",
  additionalProperties: false,
  required: ["ficha", "mensaje"],
  properties: {
    ficha: ESQUEMA_FICHA,
    mensaje: { type: "string", description: "Lo que le dices al comercial: confirma lo que entendiste y haz la siguiente pregunta." },
  },
};

// Un turno de la entrevista: incorpora la respuesta del comercial y pregunta lo siguiente que falta.
export async function turnoEntrevista(ficha: Ficha, historial: Turno[], respuesta: string | null, proyectoId: string) {
  const pendientes = faltantes(ficha).map((c) => c.etiqueta);
  const r = await pedirJson<{ ficha: Ficha; mensaje: string }>({
    canal: "entrevista",
    modelo: env.modeloChat,
    instrucciones: `${CONTEXTO}
Entrevistas al comercial que presentó la propuesta para completar la ficha. Reglas:
- Escribe en español de Colombia, tuteando, breve y directo. Sin saludos largos ni elogios.
- Pregunta máximo dos datos por mensaje, empezando por los indispensables.
- Incorpora a la ficha lo que el comercial responda, sin borrar lo que ya estaba. Si responde que no sabe, déjalo en null y sigue.
- Devuelve la ficha completa actualizada (con todas las partidas que ya tenía).
- Cuando no falte nada indispensable, dile que la ficha está completa y que puede crear el proyecto.`,
    contenido: [{
      type: "input_text",
      text: JSON.stringify({ ficha, indispensables_que_faltan: pendientes, conversacion: historial.slice(-12), respuesta_del_comercial: respuesta }),
    }],
    nombreEsquema: "turno_entrevista",
    esquema: ESQUEMA_TURNO,
    proyectoId,
  });
  const nueva = unirFicha(ficha, r.ficha);
  return { ficha: nueva, mensaje: asegurarFaltantes(r.mensaje, faltantes(nueva).map((c) => c.etiqueta)) };
}
