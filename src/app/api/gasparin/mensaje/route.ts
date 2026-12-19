import { conSesion, error, json, leerJson } from "@/lib/api";
import { responder } from "@/lib/gasparin/agente";
import { agregarMensajes, guardarFeedback } from "@/lib/gasparin/servidor";
import { supabaseAdmin } from "@/lib/supabase/admin";
import type { Mensaje } from "@/lib/gasparin/servidor";

export const maxDuration = 60;

export const POST = (req: Request) =>
  conSesion(async (u) => {
    const b = await leerJson<{ texto?: string; ruta?: string; pantalla?: string; recorrido?: string | null }>(req);
    const texto = (b.texto ?? "").trim().slice(0, 2000);
    if (!texto) return error("Escribe tu pregunta.");
    const ruta = (b.ruta ?? "/panel").slice(0, 300);
    const { data } = await supabaseAdmin().from("gasparin_conversacion").select("mensajes").eq("usuario_id", u.id).maybeSingle();
    const historial = (data?.mensajes ?? []) as Mensaje[];
    const r = await responder(u, { texto, ruta, pantalla: b.pantalla ?? "", historial, recorrido: b.recorrido ?? null });
    if (r.feedback) await guardarFeedback(u, { ...r.feedback, ruta });
    const ahora = new Date().toISOString();
    await agregarMensajes(u.id, [
      { rol: "usuario", texto, ruta, en: ahora },
      { rol: "gasparin", texto: r.respuesta, ruta, en: ahora },
    ]);
    return json({ respuesta: r.respuesta, acciones: r.acciones, feedback: !!r.feedback });
  });
