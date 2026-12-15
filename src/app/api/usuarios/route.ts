import { conPermiso, error, json, leerJson } from "@/lib/api";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { ROLES, type Rol } from "@/lib/supabase/server";

const correoValido = (c: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c);

export async function POST(req: Request) {
  return conPermiso("gestionarUsuarios", async () => {
    const b = await leerJson<{ nombre?: string; correo?: string; rol?: Rol; documento?: string }>(req);
    const nombre = (b.nombre ?? "").trim().slice(0, 80);
    const correo = (b.correo ?? "").trim().toLowerCase();
    if (!nombre || !correoValido(correo)) return error("Escribe el nombre y un correo válido.");
    if (!b.rol || !(b.rol in ROLES)) return error("Elige el rol del usuario.");
    const sb = supabaseAdmin();
    const { data: ya } = await sb.from("usuario").select("id").eq("correo", correo).maybeSingle();
    if (ya) return error("Ya hay un usuario con ese correo. Búscalo en la lista para editarlo.");
    let id: string | null = null;
    const creado = await sb.auth.admin.createUser({ email: correo, email_confirm: true });
    if (creado.data.user) id = creado.data.user.id;
    else {
      const { data } = await sb.auth.admin.listUsers({ page: 1, perPage: 1000 });
      id = data.users.find((x) => x.email?.toLowerCase() === correo)?.id ?? null;
    }
    if (!id) return error("No pudimos crear el usuario. Intenta de nuevo en un momento.", 500);
    const { error: e } = await sb.from("usuario").insert({ id, correo, nombre, rol: b.rol, documento: b.documento?.trim() || null });
    if (e) return error("No pudimos crear el usuario. Intenta de nuevo en un momento.", 500);
    return json({ ok: true });
  });
}

export async function PATCH(req: Request) {
  return conPermiso("gestionarUsuarios", async (u) => {
    const b = await leerJson<{ id?: string; activo?: boolean; rol?: Rol; documento?: string; costo_hora?: number | string | null }>(req);
    if (!b.id) return error("No sabemos qué usuario cambiar. Recarga la página.");
    if (b.id === u.id && b.activo === false) return error("No puedes desactivar tu propio usuario.");
    const cambios: Record<string, unknown> = {};
    if (typeof b.activo === "boolean") cambios.activo = b.activo;
    if (b.rol && b.rol in ROLES) cambios.rol = b.rol;
    if (typeof b.documento === "string") cambios.documento = b.documento.trim() || null;
    if (b.costo_hora !== undefined) cambios.costo_hora = Number(String(b.costo_hora ?? "").replace(/\D/g, "")) || null;
    const sb = supabaseAdmin();
    await sb.from("usuario").update(cambios).eq("id", b.id);
    if (typeof b.activo === "boolean") await sb.auth.admin.updateUserById(b.id, { ban_duration: b.activo ? "none" : "876000h" });
    return json({ ok: true });
  });
}
