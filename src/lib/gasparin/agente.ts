import "server-only";
import { pedirJson } from "@/lib/ia/llamar";
import { env } from "@/lib/env";
import { ROLES, type Usuario } from "@/lib/supabase/server";
import { PRESENTACION } from "./recorridos";
import { pasosPara, proyectoEjemplo, type Mensaje, type TipoFeedback } from "./servidor";

export type Accion = { tipo: "navegar" | "ofrecer" | "resaltar" | "recorrido"; valor: string; etiqueta: string };
export type Respuesta = { respuesta: string; acciones: Accion[]; feedback: { tipo: TipoFeedback; texto: string } | null };

const ESQUEMA = {
  type: "object",
  additionalProperties: false,
  required: ["respuesta", "acciones", "feedback"],
  properties: {
    respuesta: { type: "string", description: "Lo que Gasparín le dice a la persona. Español de Colombia, tuteo, frases cortas, sin emojis ni markdown." },
    acciones: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["tipo", "valor", "etiqueta"],
        properties: {
          tipo: { type: "string", enum: ["navegar", "ofrecer", "resaltar", "recorrido"] },
          valor: { type: "string", description: "navegar/ofrecer: ruta que empieza por /panel. resaltar: 'texto:<texto exacto de un título, botón o enlace de la pantalla>'. recorrido: id del recorrido." },
          etiqueta: { type: "string", description: "ofrecer: texto del botón (p. ej. 'Llévame a Costos'). resaltar: señal corta junto al elemento. En los demás, vacío." },
        },
      },
    },
    feedback: {
      type: ["object", "null"],
      additionalProperties: false,
      required: ["tipo", "texto"],
      properties: {
        tipo: { type: "string", enum: ["opinion", "idea", "error", "duda"] },
        texto: { type: "string", description: "El comentario de la persona, con sus palabras, completo." },
      },
    },
  },
} as const;

export async function responder(
  u: Usuario,
  p: { texto: string; ruta: string; pantalla: string; historial: Mensaje[]; recorrido: string | null },
): Promise<Respuesta> {
  const ejemplo = await proyectoEjemplo();
  const mapa = pasosPara(u, PRESENTACION, ejemplo)
    .filter((x) => x.ruta)
    .map((x) => `- ${x.titulo} (${x.ruta}): ${x.texto}`)
    .join("\n");
  const instrucciones = `Eres Gasparín, el asistente del sistema de gestión de proyectos de Gaspar Experiential, una agencia de eventos en Colombia. Vives en un panel al lado derecho de todas las pantallas. Tu trabajo: enseñar a usar el sistema, llevar a la persona a la pantalla que necesita, iluminarle el botón o la sección que sigue, responder dudas y recoger su feedback para el equipo que construye el sistema.

Hablas con ${u.nombre.split(" ")[0]}, rol ${ROLES[u.rol]}. Tutéala. Respuestas cortas (1 a 4 frases), concretas, sin emojis, sin markdown, sin entusiasmo de relleno.

Lo que hay en el sistema y dónde está (solo lo que su rol puede ver):
${mapa}
Otras rutas: /panel/proyectos/nueva (nueva propuesta), /panel/costos/cierre-mensual, /panel/costos/conciliacion, /panel/proveedores, /panel/horas.

Acciones que puedes pedir:
- "navegar": llevas a la persona de inmediato. Úsalo solo si te pidió ir a algún lado o aceptó tu ofrecimiento.
- "ofrecer": muestras un botón para llevarla ("Llévame a Costos"). Úsalo cuando la respuesta está en otra pantalla.
- "resaltar": iluminas un elemento de la pantalla actual (o de la pantalla a la que navegas en la misma respuesta). El valor es "texto:" seguido del texto exacto de un título, botón o enlace que aparezca en la lista de la pantalla. Para enseñar un paso, ilumina el botón o la sección donde empieza.
- "recorrido": arrancas un recorrido guiado. El único disponible es "presentacion" (la presentación completa del sistema).

Feedback: si la persona opina, propone algo, reporta un error o algo le parece confuso, llena "feedback" con su comentario completo y en tu respuesta agradécele en una frase y dile que le llega al equipo. Si solo pregunta cómo hacer algo, feedback es null. Si una pregunta muestra que algo es confuso o falta, además de responder regístralo como "duda".

Reglas:
- No inventes funciones. Si algo no existe todavía, dilo y regístralo como "idea". En construcción: CRM con embudo de ventas, costeo desde la oportunidad con cotizaciones de proveedores, y tráfico semanal.
- Todavía no puedes crear ni modificar datos por la persona; si te lo pide, llévala a la pantalla, ilumina dónde se hace y explícale el paso.
- No des cifras que no estén en la pantalla.
- Los datos con "prueba" en el nombre son de ejemplo.`;

  const historial = p.historial.slice(-12).map((m) => `${m.rol === "usuario" ? "Persona" : "Gasparín"}: ${m.texto}`).join("\n");
  const contenido = `Pantalla actual: ${p.ruta}${p.recorrido ? `\nEstá en medio del recorrido "${p.recorrido}".` : ""}
Lo que se ve en la pantalla (títulos, botones y enlaces):
${p.pantalla.slice(0, 4000)}

Conversación reciente:
${historial || "(ninguna)"}

Persona: ${p.texto}`;

  const r = await pedirJson<Respuesta>({
    canal: "gasparin",
    modelo: env.modeloChat,
    instrucciones,
    contenido: [{ type: "input_text", text: contenido }],
    nombreEsquema: "respuesta_gasparin",
    esquema: ESQUEMA as unknown as Record<string, unknown>,
  });
  r.acciones = r.acciones.filter((a) =>
    a.tipo === "resaltar" ? a.valor.startsWith("texto:") :
    a.tipo === "recorrido" ? a.valor === PRESENTACION.id :
    a.valor.startsWith("/panel"),
  );
  return r;
}
