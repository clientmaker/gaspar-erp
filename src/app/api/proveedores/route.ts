import { conPermiso, error, json } from "@/lib/api";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { camposProveedor, formAObjeto } from "@/lib/terceros-api";
import { guardarDocumento } from "@/lib/terceros";

// Crea un proveedor; si viene el RUT o la certificación bancaria, quedan en sus documentos.
export async function POST(req: Request) {
  return conPermiso("gestionarProveedores", async (u) => {
    const f = await req.formData();
    const c = camposProveedor(formAObjeto(f));
    if (!c.razon_social) return error("Escribe la razón social del proveedor.");
    const lectura = f.get("lectura_rut");
    const sb = supabaseAdmin();
    const { data, error: e } = await sb.from("proveedor").insert({ ...c, lectura_rut: typeof lectura === "string" && lectura ? JSON.parse(lectura) : null, creado_por: u.id }).select("id").single();
    if (e) return error(e.code === "23505" ? "Ya existe un proveedor con ese NIT. Búscalo en la lista." : "No pudimos crear el proveedor. Intenta de nuevo.", e.code === "23505" ? 409 : 500);
    for (const tipo of ["rut", "certificacion_bancaria"]) {
      const a = f.get(tipo);
      if (a instanceof File && a.size > 0) await guardarDocumento({ proveedorId: data.id, tipo, archivo: a, usuarioId: u.id });
    }
    // Las partidas, órdenes y costos que ya lo nombraban quedan amarrados a él.
    await amarrarProveedor(data.id, String(c.razon_social), (c.nombre_comercial as string | null) ?? null);
    return json({ id: data.id });
  });
}

async function amarrarProveedor(id: string, razon: string, comercial: string | null) {
  const sb = supabaseAdmin();
  for (const nombre of [razon, comercial].filter(Boolean) as string[]) {
    await sb.from("partida").update({ proveedor_id: id }).is("proveedor_id", null).ilike("proveedor", nombre);
    await sb.from("orden_compra").update({ proveedor_id: id }).is("proveedor_id", null).ilike("proveedor", nombre);
    await sb.from("costo").update({ proveedor_id: id }).is("proveedor_id", null).ilike("proveedor", nombre);
  }
}
