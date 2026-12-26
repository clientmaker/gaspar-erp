import { conSesion, error, json, leerJson } from "@/lib/api";
import { agregarMensajes } from "@/lib/gasparin/servidor";
import { PREGUNTAS } from "@/lib/gasparin/preguntas";

// Gasparín pregunta por su cuenta qué le parece una pantalla; queda en la conversación para que la respuesta llegue al agente.
export const POST = (req: Request) =>
  conSesion(async (u) => {
    const b = await leerJson<{ pantalla?: string; ruta?: string }>(req);
    const p = PREGUNTAS.find((x) => x.clave === b.pantalla);
    if (!p) return error("Pantalla desconocida.");
    const texto = `${u.nombre.split(" ")[0]}, una pregunta: ${p.texto}`;
    await agregarMensajes(u.id, [{ rol: "gasparin", texto, ruta: (b.ruta ?? "").slice(0, 300), en: new Date().toISOString(), tipo: "pregunta", pantalla: p.clave }]);
    return json({ texto });
  });
