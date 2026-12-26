import { conPermiso, conSesion, error, json, leerJson } from "@/lib/api";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { agregarMensajes, guardarFeedback, TIPOS_FEEDBACK, type TipoFeedback } from "@/lib/gasparin/servidor";

// Comentario directo (botón "Dejar un comentario" o respuesta a una pregunta del recorrido).
export const POST = (req: Request) =>
  conSesion(async (u) => {
    const b = await leerJson<{ tipo?: string; texto?: string; ruta?: string; recorrido?: string; paso?: number; pregunta?: string }>(req);
    const texto = (b.texto ?? "").trim().slice(0, 4000);
    if (!texto) return error("Escribe el comentario antes de enviarlo.");
    const tipo = (b.tipo && b.tipo in TIPOS_FEEDBACK ? b.tipo : "opinion") as TipoFeedback;
    await guardarFeedback(u, { tipo, texto, ruta: b.ruta, recorrido: b.recorrido, paso: b.paso ?? null, pregunta: b.pregunta });
    const ahora = new Date().toISOString();
    const gracias = "Gracias, ya le llegó al equipo.";
    await agregarMensajes(u.id, [
      ...(b.pregunta ? [{ rol: "gasparin" as const, texto: b.pregunta, ruta: b.ruta, en: ahora, tipo: "comentario" as const }] : []),
      { rol: "usuario", texto, ruta: b.ruta, en: ahora, tipo: "comentario" },
      { rol: "gasparin", texto: gracias, ruta: b.ruta, en: ahora, tipo: "comentario" },
    ]);
    return json({ ok: true, respuesta: gracias });
  });

// El administrador marca un comentario como revisado.
export const PATCH = (req: Request) =>
  conPermiso("gestionarUsuarios", async (u) => {
    if (u.rol !== "admin") return error("Solo el administrador revisa los comentarios.", 403);
    const b = await leerJson<{ id?: string; revisado?: boolean }>(req);
    if (!b.id) return error("Falta el comentario.");
    await supabaseAdmin().from("feedback").update({ revisado: !!b.revisado }).eq("id", b.id);
    return json({ ok: true });
  });
