import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { puede, ROLES, type Permiso, type Usuario } from "@/lib/supabase/server";
import { enviarCorreo } from "@/lib/correo";
import { env } from "@/lib/env";
import { DURACIONES } from "./duraciones";
import { NOVEDADES, PRESENTACION, RECORRIDOS, type Paso, type Recorrido } from "./recorridos";

export type Mensaje = { rol: "usuario" | "gasparin"; texto: string; ruta?: string; en: string; tipo?: "chat" | "pregunta" | "comentario"; pantalla?: string };
export type EstadoRecorrido = { recorrido: string; paso: number; estado: "en_curso" | "terminado" | "descartado"; actualizado_en: string };

const MAX_MENSAJES = 40;

// Pasos que el rol del usuario puede ver, con la ruta del proyecto de ejemplo resuelta.
export function pasosPara(u: Usuario, r: Recorrido, ejemplo: string | null): (Paso & { audio?: string; duracion: number })[] {
  return r.pasos
    .map((p, i) => {
      const clave = `${r.id}-${i}`;
      return { ...p, audio: p.voz && DURACIONES[clave] ? `/gasparin/voz/${clave}.mp3` : undefined, duracion: DURACIONES[clave] ?? 8 };
    })
    .filter((p) => !p.permiso || puede(u, p.permiso as Permiso))
    .filter((p) => !p.ruta?.startsWith("proyecto:") || ejemplo)
    .map((p) => (p.ruta?.startsWith("proyecto:ejemplo") ? { ...p, ruta: `/panel/proyectos/${ejemplo}${p.ruta.slice("proyecto:ejemplo".length)}` } : p));
}

// Un proyecto en ejecución para mostrar todas las pestañas; si no hay, uno en producción.
export async function proyectoEjemplo(): Promise<string | null> {
  for (const estado of ["ejecutado", "aprobado"]) {
    const { data } = await supabaseAdmin().from("proyecto").select("id").eq("estado", estado).order("actualizado_en", { ascending: false }).limit(1);
    if (data?.[0]) return data[0].id as string;
  }
  return null;
}

export async function estadoGasparin(u: Usuario) {
  const sb = supabaseAdmin();
  const [{ data: conv }, { data: recs }, ejemplo, { data: preg }] = await Promise.all([
    sb.from("gasparin_conversacion").select("mensajes").eq("usuario_id", u.id).maybeSingle(),
    sb.from("gasparin_recorrido").select("recorrido, paso, estado, actualizado_en").eq("usuario_id", u.id),
    proyectoEjemplo(),
    sb.from("gasparin_mensaje").select("pantalla").eq("usuario_id", u.id).eq("tipo", "pregunta"),
  ]);
  const avance = (recs ?? []) as EstadoRecorrido[];
  const presentacion = avance.find((r) => r.recorrido === PRESENTACION.id);
  // Novedades: las publicadas desde que la persona terminó o dejó la presentación, que su rol puede ver y que no ha visto.
  const recorridos = Object.fromEntries(
    Object.values(RECORRIDOS).map((r) => [r.id, { id: r.id, nombre: r.nombre, pasos: pasosPara(u, r, ejemplo) }]),
  );
  const novedades = presentacion && presentacion.estado !== "en_curso"
    ? NOVEDADES.filter((n) => n.publicado >= presentacion.actualizado_en.slice(0, 10) && recorridos[n.id].pasos.length > 0 && !avance.some((r) => r.recorrido === n.id))
    : [];
  return {
    nombre: u.nombre.split(" ")[0],
    puedeLimpiar: puede(u, "limpiarDatosPrueba"),
    preguntadas: [...new Set((preg ?? []).map((p) => p.pantalla as string))],
    mensajes: ((conv?.mensajes ?? []) as Mensaje[]).slice(-MAX_MENSAJES),
    avance,
    recorridos,
    pendiente: !presentacion ? PRESENTACION.id : novedades[0]?.id ?? null,
  };
}

export async function agregarMensajes(usuarioId: string, nuevos: Mensaje[]) {
  const sb = supabaseAdmin();
  const { data } = await sb.from("gasparin_conversacion").select("mensajes").eq("usuario_id", usuarioId).maybeSingle();
  const mensajes = [...((data?.mensajes ?? []) as Mensaje[]), ...nuevos].slice(-MAX_MENSAJES);
  await Promise.all([
    sb.from("gasparin_conversacion").upsert({ usuario_id: usuarioId, mensajes, actualizado_en: new Date().toISOString() }),
    // Historial completo, sin recortar.
    sb.from("gasparin_mensaje").insert(nuevos.map((m) => ({
      usuario_id: usuarioId, rol: m.rol, texto: m.texto, ruta: m.ruta ?? null, tipo: m.tipo ?? "chat", pantalla: m.pantalla ?? null, creado_en: m.en,
    }))),
  ]);
  return mensajes;
}

export const TIPOS_FEEDBACK = { opinion: "Opinión", idea: "Idea", error: "Error", duda: "Duda" } as const;
export type TipoFeedback = keyof typeof TIPOS_FEEDBACK;

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

// Guarda el comentario y le avisa al administrador por correo.
export async function guardarFeedback(u: Usuario, f: { tipo: TipoFeedback; texto: string; ruta?: string | null; recorrido?: string | null; paso?: number | null; pregunta?: string | null }) {
  await supabaseAdmin().from("feedback").insert({
    usuario_id: u.id, tipo: f.tipo, texto: f.texto, ruta: f.ruta ?? null, recorrido: f.recorrido ?? null, paso: f.paso ?? null,
  });
  // Le llega a quien recibe las alertas o, si no está configurado, a los administradores.
  let para = env.correoAlertas;
  if (!para) {
    const { data } = await supabaseAdmin().from("usuario").select("correo").eq("rol", "admin").eq("activo", true).limit(1);
    para = (data?.[0]?.correo as string | undefined) ?? "";
  }
  if (!para) return;
  const donde = f.ruta ? `${env.appUrl}${f.ruta}` : "";
  const asunto = `${TIPOS_FEEDBACK[f.tipo]} de ${u.nombre} en el sistema`;
  const lineas = [
    `${u.nombre} (${ROLES[u.rol]}) dejó un comentario:`,
    "",
    ...(f.pregunta ? [`Pregunta de Gasparín: ${f.pregunta}`] : []),
    f.texto,
    "",
    ...(donde ? [`Pantalla: ${donde}`] : []),
    `Todos los comentarios: ${env.appUrl}/panel/feedback`,
  ];
  const html = `<p>${esc(u.nombre)} (${esc(ROLES[u.rol])}) dejó un comentario:</p>${f.pregunta ? `<p style="color:#666">Pregunta de Gasparín: ${esc(f.pregunta)}</p>` : ""}<blockquote style="border-left:3px solid #8229D2;margin:0;padding:4px 12px">${esc(f.texto).replace(/\n/g, "<br>")}</blockquote>${donde ? `<p>Pantalla: <a href="${donde}">${esc(f.ruta!)}</a></p>` : ""}<p><a href="${env.appUrl}/panel/feedback">Ver todos los comentarios</a></p>`;
  await enviarCorreo(para, asunto, html, lineas.join("\n"));
}
