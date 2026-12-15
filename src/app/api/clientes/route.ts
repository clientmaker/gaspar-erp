import { conPermiso, error, json } from "@/lib/api";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { camposCliente, formAObjeto } from "@/lib/terceros-api";
import { guardarDocumento } from "@/lib/terceros";

export async function POST(req: Request) {
  return conPermiso("gestionarClientes", async (u) => {
    const f = await req.formData();
    const c = camposCliente(formAObjeto(f));
    if (!c.nombre) c.nombre = c.razon_social;
    if (!c.nombre) return error("Escribe el nombre del cliente.");
    const lectura = f.get("lectura_rut");
    const sb = supabaseAdmin();
    if (c.nit) {
      const { data: ya } = await sb.from("cliente").select("id").eq("nit", c.nit).maybeSingle();
      if (ya) return error("Ya existe un cliente con ese NIT. Búscalo en la lista.", 409);
    }
    const { data, error: e } = await sb.from("cliente").insert({ ...c, lectura_rut: typeof lectura === "string" && lectura ? JSON.parse(lectura) : null }).select("id").single();
    if (e) return error(e.code === "23505" ? "Ya existe un cliente con ese nombre." : "No pudimos crear el cliente. Intenta de nuevo.", e.code === "23505" ? 409 : 500);
    const rut = f.get("rut");
    if (rut instanceof File && rut.size > 0) await guardarDocumento({ clienteId: data.id, tipo: "rut", archivo: rut, usuarioId: u.id });
    return json({ id: data.id });
  });
}
