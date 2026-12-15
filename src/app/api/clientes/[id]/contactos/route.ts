import { conPermiso, error, json, leerJson } from "@/lib/api";
import { supabaseAdmin } from "@/lib/supabase/admin";

// Contactos del cliente: el principal recibe la encuesta de satisfacción y el informe del proyecto.
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return conPermiso("gestionarClientes", async () => {
    const { id } = await ctx.params;
    const b = await leerJson<{ nombre?: string; cargo?: string; correo?: string; celular?: string; principal?: boolean }>(req);
    if (!b.nombre?.trim()) return error("Escribe el nombre del contacto.");
    const correo = b.correo?.trim() || null;
    if (correo && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo)) return error("Ese correo no parece válido. Revísalo.");
    const sb = supabaseAdmin();
    if (b.principal) await sb.from("contacto_cliente").update({ principal: false }).eq("cliente_id", id);
    const { count } = await sb.from("contacto_cliente").select("id", { count: "exact", head: true }).eq("cliente_id", id);
    await sb.from("contacto_cliente").insert({ cliente_id: id, nombre: b.nombre.trim(), cargo: b.cargo?.trim() || null, correo, celular: b.celular?.trim() || null, principal: !!b.principal || !count });
    return json({ ok: true });
  });
}

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return conPermiso("gestionarClientes", async () => {
    const { id } = await ctx.params;
    const contacto = new URL(req.url).searchParams.get("contacto");
    if (!contacto) return error("Falta el contacto.");
    await supabaseAdmin().from("contacto_cliente").delete().eq("id", contacto).eq("cliente_id", id);
    return json({ ok: true });
  });
}
