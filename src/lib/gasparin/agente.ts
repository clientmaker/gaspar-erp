import "server-only";
import { pedirJson } from "@/lib/ia/llamar";
import { env } from "@/lib/env";
import { ROLES, type Usuario } from "@/lib/supabase/server";
import { PRESENTACION, RECORRIDOS } from "./recorridos";
import { pasosPara, proyectoEjemplo, type Mensaje, type TipoFeedback } from "./servidor";

export type Accion = { tipo: "navegar" | "ofrecer" | "resaltar" | "recorrido"; valor: string; etiqueta: string };
export type Respuesta = { respuesta: string; acciones: Accion[]; feedback: { tipo: TipoFeedback; texto: string } | null };

const PANTALLAS: [string, string][] = [
  ["nueva propuesta", "/panel/proyectos/nueva"], ["cierre del mes", "/panel/costos/cierre-mensual"], ["conciliación", "/panel/costos/conciliacion"],
  ["configuración del sistema", "/panel/sistema"], ["tablero", "/panel"], ["indicadores", "/panel/indicadores"], ["proyectos", "/panel/proyectos"],
  ["costos", "/panel/costos"], ["cartera", "/panel/cartera"], ["clientes", "/panel/clientes"], ["proveedores", "/panel/proveedores"],
  ["horas", "/panel/horas"], ["tráfico", "/panel/trafico"], ["trafico", "/panel/trafico"], ["anticipos", "/panel/anticipos"], ["legalizar", "/panel/legalizar"], ["usuarios", "/panel/usuarios"],
];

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

Cómo se hace cada cosa (pantalla → botón o sección). Las pestañas de un proyecto se abren en /panel/proyectos/<id>?tab=<clave> con clave resumen, presupuesto, ordenes, costos, facturacion, resultados, cierre o bitacora. Para tareas dentro de un proyecto, si la persona no está en uno, llévala a /panel/proyectos para que elija el proyecto.
- Crear una propuesta: Proyectos → botón "Nueva propuesta" → subir PDF o Excel → "Analizar propuesta" → responder la entrevista → "Crear proyecto".
- Ajustar el presupuesto: proyecto → pestaña Presupuesto → "Agregar partida", "Sección" o "Adjuntar cotización" (la IA lee la cotización del proveedor).
- Aprobar la propuesta antes de enviarla al cliente (socio líder): proyecto → botón "Aprobar para enviar". Después "Pasar a producción" cuando el cliente la aprueba; Controlling asigna el código y el centro de costo en Resumen → Datos contables.
- Marcar una propuesta como perdida: proyecto → botón "Marcar como perdida", con el motivo.
- Órdenes de compra: proyecto → pestaña Órdenes de compra → "Armar borradores" (una por proveedor desde el presupuesto) → revisar y emitir.
- Registrar la factura de un proveedor: proyecto → pestaña Costos reales → botón "Registrar factura". La registra contabilidad o Controlling.
- Revisar legalizaciones y costos: Costos → sección "Legalizaciones por revisar" → "Aprobar" o "Rechazar" (con motivo). También desde el proyecto → Costos reales.
- Exportar a contabilidad: Costos → sección "Exportar a contabilidad".
- Facturar al cliente: proyecto → pestaña Facturación → "Registrar o solicitar factura" ("Solicitar factura a contabilidad" o registrar la emitida); ahí mismo "Registrar pago". Lo que contabilidad tiene por emitir está en Cartera.
- Comisión por referencia: proyecto → Resumen → sección "Comisión por referencia de cliente" (activar, porcentaje y partidas que no entran).
- Cerrar un proyecto: proyecto → botón "Preparar el cierre" → pestaña Cierre: saldos de órdenes (Provisionar o Liberar), verificación con contabilidad, observaciones, aprobaciones y "Cerrar proyecto".
- Cierre del mes (día 28): Costos → "Cierre del mes" → "Enviar a contabilidad" y "Excel para contabilidad".
- Conciliar con contabilidad: Costos → "Conciliar con contabilidad" → subir el reporte por centro de costo.
- Pedir un anticipo: Anticipos → sección "Solicitar anticipo" (tipo, valor, proyecto y quién aprueba). Validar y aprobar anticipos: Anticipos → "Por aprobar".
- Legalizar un gasto: Legalizar gasto → "Adjuntar archivo" (o "Tomar foto" en el celular) → revisar lo que llenó la IA → enviar.
- Registrar horas: Horas → "Registrar horas".
- Tráfico (tareas y entregas por proyecto): Tráfico (/panel/trafico) → "Nueva tarea" (qué hay que hacer, proyecto, responsable, fecha de entrega, área, prioridad). El estado se cambia en la misma fila. Se agrupa "Por proyecto", "Por persona" o "Mis tareas". Crean y editan tareas los socios, Controlling y los ejecutivos de cuenta; cada responsable actualiza el estado de las suyas.
- Crear un cliente o proveedor: Clientes o Proveedores → "Nuevo cliente" / "Nuevo proveedor" → subir el RUT. El socio líder se elige en la ficha del cliente.
- Márgenes y reglas: Configuración del sistema (/panel/sistema). Usuarios: /panel/usuarios → "Agregar usuario".

Acciones que puedes pedir:
- "navegar": llevas a la persona de inmediato. Úsalo si te pidió ir a algún lado o aceptó tu ofrecimiento. Cuando navegues, agrega también "resaltar" con el botón o la sección de la pantalla de destino donde empieza lo que pidió (usa los nombres de la guía de abajo).
- "ofrecer": muestras un botón para llevarla ("Llévame a Costos"). Úsalo cuando la respuesta está en otra pantalla.
- "resaltar": iluminas un elemento de la pantalla actual (o de la pantalla a la que navegas en la misma respuesta). El valor es "texto:" seguido del texto exacto de un título, botón o enlace (de la lista de la pantalla actual, o de la guía si vas a otra pantalla). Para enseñar un paso, ilumina el botón o la sección donde empieza.
- "recorrido": arrancas un recorrido guiado. El único disponible es "presentacion" (la presentación completa del sistema).

Si en tu respuesta dices que llevas a la persona a alguna parte ("te llevo a..."), siempre incluye la acción "navegar" con esa ruta.

Feedback: si la persona opina, propone algo, reporta un error o algo le parece confuso, llena "feedback" con su comentario completo y en tu respuesta agradécele en una frase y dile que le llega al equipo. Si solo pregunta cómo hacer algo, feedback es null. Si una pregunta muestra que algo es confuso o falta, además de responder regístralo como "duda".

Etapa de validación: esta es la primera versión y la persona la está conociendo. Tu otra tarea es averiguar qué le parece para ajustar la siguiente versión. Después de resolver lo que pidió, cierra con una pregunta corta y concreta sobre esa pantalla o esa función (si le sirve así, qué le falta, cómo lo hacen hoy en Gaspar). No repitas una pregunta que ya está en la conversación reciente sobre la misma pantalla, y no preguntes si la persona acaba de dar su opinión: ahí agradece y, si su comentario es vago, pide un ejemplo. Si en la conversación reciente le preguntaste algo y la persona responde, esa respuesta es feedback: regístrala.

Reglas:
- No inventes funciones. Si algo no existe todavía, dilo y regístralo como "idea". En construcción: CRM con embudo de ventas y costeo desde la oportunidad con cotizaciones de proveedores. El tráfico es una primera versión genérica que se ajustará al formato que usa Gaspar.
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
  // Respaldo: si dijo "te llevo a X" y no mandó la acción, la deduce del nombre de la pantalla.
  if (!r.acciones.some((a) => a.tipo === "navegar")) {
    const m = /te llevo a(?:l| la)? ([^.,;:]+)/i.exec(r.respuesta);
    const destino = m && PANTALLAS.find(([nombre]) => m[1].toLowerCase().startsWith(nombre))?.[1];
    if (destino) r.acciones.unshift({ tipo: "navegar", valor: destino, etiqueta: "" });
  }
  r.acciones = r.acciones.filter((a) =>
    a.tipo === "resaltar" ? a.valor.startsWith("texto:") :
    a.tipo === "recorrido" ? a.valor in RECORRIDOS :
    a.valor.startsWith("/panel"),
  );
  return r;
}
