import { conPermiso, error, json } from "@/lib/api";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { leerRut } from "@/lib/ia/rut";

export const maxDuration = 60;

// La IA lee el RUT y dice si ya existe un proveedor o cliente con ese NIT.
export async function POST(req: Request) {
  return conPermiso("gestionarClientes", async () => {
    const f = await req.formData();
    const archivo = f.get("rut");
    if (!(archivo instanceof File) || !(archivo.type === "application/pdf" || archivo.type.startsWith("image/"))) return error("Adjunta el RUT en PDF o como foto.");
    if (archivo.size > 15 * 1024 * 1024) return error("El RUT pesa más de 15 MB. Descárgalo de nuevo desde la DIAN.");
    const lectura = await leerRut({ nombre: archivo.name, tipo: archivo.type, datos: Buffer.from(await archivo.arrayBuffer()) });
    if (!lectura.nit && !lectura.razon_social) return error("No pudimos leer ese archivo como un RUT. Revisa que sea el formulario de la DIAN completo.");
    const sb = supabaseAdmin();
    const [{ data: prov }, { data: cli }] = lectura.nit
      ? await Promise.all([
          sb.from("proveedor").select("id, razon_social").eq("nit", lectura.nit).maybeSingle(),
          sb.from("cliente").select("id, nombre").eq("nit", lectura.nit).maybeSingle(),
        ])
      : [{ data: null }, { data: null }];
    return json({ lectura, proveedor: prov, cliente: cli });
  });
}
