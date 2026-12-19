import "server-only";
import { NextResponse } from "next/server";
import { puede, usuarioActual, type Permiso, type Usuario } from "@/lib/supabase/server";
import { IaNoDisponible } from "@/lib/ia/llamar";

export const json = (data: unknown, status = 200) => NextResponse.json(data, { status });
export const error = (mensaje: string, status = 400) => NextResponse.json({ error: mensaje }, { status });

// Envuelve una ruta: exige sesión y permiso, y convierte errores en respuestas legibles.
export async function conPermiso(permiso: Permiso, fn: (u: Usuario) => Promise<Response>): Promise<Response> {
  const u = await usuarioActual();
  if (!u) return error("Tu sesión venció. Vuelve a ingresar para continuar.", 401);
  if (!puede(u, permiso)) return error("Tu rol no tiene permiso para esta acción. Pídeselo al administrador.", 403);
  try {
    return await fn(u);
  } catch (e) {
    if (e instanceof IaNoDisponible) return error(e.message, 503);
    console.error(e instanceof Error ? e.message : e);
    return error("Tuvimos un problema al procesar la solicitud. Intenta de nuevo en un momento.", 500);
  }
}

// Igual que conPermiso, para lo que puede usar cualquier persona con sesión (Gasparín, feedback).
export async function conSesion(fn: (u: Usuario) => Promise<Response>): Promise<Response> {
  const u = await usuarioActual();
  if (!u) return error("Tu sesión venció. Vuelve a ingresar para continuar.", 401);
  try {
    return await fn(u);
  } catch (e) {
    if (e instanceof IaNoDisponible) return error(e.message, 503);
    console.error(e instanceof Error ? e.message : e);
    return error("Tuvimos un problema al procesar la solicitud. Intenta de nuevo en un momento.", 500);
  }
}

export async function leerJson<T = Record<string, unknown>>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    return {} as T;
  }
}

export async function bitacora(proyectoId: string, tipo: string, texto: string, usuarioId: string | null) {
  const { supabaseAdmin } = await import("@/lib/supabase/admin");
  await supabaseAdmin().from("evento_proyecto").insert({ proyecto_id: proyectoId, tipo, texto, usuario_id: usuarioId });
}

// Respuesta que pide al usuario confirmar algo (sobrecosto, margen bajo) y reenviar con `campo` en verdadero.
export const confirmar = (mensaje: string, campo: string, pregunta: string) =>
  NextResponse.json({ error: mensaje, confirmar: campo, pregunta }, { status: 409 });
