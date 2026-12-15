import "server-only";
import { randomBytes } from "node:crypto";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { enviarCorreo } from "@/lib/correo";
import { env } from "@/lib/env";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

// Crea la encuesta del proyecto para el contacto principal del cliente (si no existe ya).
export async function prepararEncuesta(proyectoId: string, usuarioId: string | null): Promise<{ id: string; correo: string | null } | null> {
  const sb = supabaseAdmin();
  const { data: ya } = await sb.from("encuesta").select("id, correo").eq("proyecto_id", proyectoId).maybeSingle();
  if (ya) return ya;
  const { data: p } = await sb.from("proyecto").select("cliente_id, contacto_cliente").eq("id", proyectoId).maybeSingle();
  if (!p) return null;
  const { data: c } = p.cliente_id
    ? await sb.from("contacto_cliente").select("nombre, correo").eq("cliente_id", p.cliente_id).order("principal", { ascending: false }).not("correo", "is", null).limit(1).maybeSingle()
    : { data: null };
  const { data } = await sb.from("encuesta").insert({
    proyecto_id: proyectoId, token: randomBytes(18).toString("hex"),
    nombre: c?.nombre ?? p.contacto_cliente ?? null, correo: c?.correo ?? null, creado_por: usuarioId,
  }).select("id, correo").single();
  return data;
}

export const enlaceEncuesta = (token: string) => `${env.appUrl}/encuesta/${token}`;

// Envía (o reenvía) la encuesta por correo.
export async function enviarEncuesta(encuestaId: string): Promise<{ ok: boolean; motivo?: string }> {
  const sb = supabaseAdmin();
  const { data: e } = await sb.from("encuesta").select("token, nombre, correo, respondida_en, proyecto(nombre)").eq("id", encuestaId).maybeSingle();
  if (!e) return { ok: false, motivo: "No encontramos la encuesta." };
  if (e.respondida_en) return { ok: false, motivo: "El cliente ya respondió esta encuesta." };
  if (!e.correo) return { ok: false, motivo: "Falta el correo del contacto. Agrégalo en la ficha del cliente o escríbelo aquí." };
  const proyecto = (e.proyecto as unknown as { nombre: string } | null)?.nombre ?? "tu evento";
  const url = enlaceEncuesta(e.token);
  const saludo = e.nombre ? `Hola, ${e.nombre.split(" ")[0]}:` : "Hola:";
  const texto = `${saludo}\n\nGracias por confiar en Gaspar para ${proyecto}. ¿Nos regalas un minuto para contarnos cómo te fue? Son tres preguntas.\n\n${url}\n\nEquipo Gaspar`;
  const html = `<p>${esc(saludo)}</p><p>Gracias por confiar en Gaspar para <b>${esc(proyecto)}</b>. ¿Nos regalas un minuto para contarnos cómo te fue? Son tres preguntas.</p><p><a href="${url}" style="display:inline-block;background:#8229d2;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:600">Responder la encuesta</a></p><p>Equipo Gaspar</p>`;
  const ok = await enviarCorreo(e.correo, `¿Cómo te fue con ${proyecto}?`, html, texto);
  if (!ok) return { ok: false, motivo: "No pudimos enviar el correo. Copia el enlace y envíalo tú." };
  await sb.from("encuesta").update({ enviada_en: new Date().toISOString() }).eq("id", encuestaId);
  return { ok: true };
}
