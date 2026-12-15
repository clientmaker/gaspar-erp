import { conPermiso, error, json, bitacora } from "@/lib/api";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { analizarPropuesta, turnoEntrevista } from "@/lib/ia/propuesta";

export const maxDuration = 120;
const TIPOS = ["application/pdf", "image/png", "image/jpeg", "image/webp"];
const MAX_MB = 20;

// Sube la propuesta, la IA la lee y abre la entrevista con el comercial.
export async function POST(req: Request) {
  return conPermiso("crearPropuesta", async (u) => {
    const form = await req.formData();
    const archivo = form.get("archivo");
    if (!(archivo instanceof File)) return error("Adjunta el archivo de la propuesta.");
    if (!TIPOS.includes(archivo.type)) return error("La propuesta debe ser PDF o imagen. Si está en PowerPoint o Word, expórtala a PDF.");
    if (archivo.size > MAX_MB * 1024 * 1024) return error(`La propuesta pesa más de ${MAX_MB} MB. Expórtala a PDF con menor calidad de imagen.`);

    const sb = supabaseAdmin();
    const { data: p, error: e1 } = await sb
      .from("proyecto")
      .insert({ nombre: archivo.name.replace(/\.[^.]+$/, "").slice(0, 120), estado: "borrador", comercial_id: u.id, creado_por: u.id })
      .select("id")
      .single();
    if (e1 || !p) return error("No pudimos crear el proyecto. Intenta de nuevo en un momento.", 500);

    const datos = Buffer.from(await archivo.arrayBuffer());
    const ruta = `${p.id}/${Date.now()}-${archivo.name.replace(/[^\w.-]+/g, "_")}`;
    await sb.storage.from("propuestas").upload(ruta, datos, { contentType: archivo.type });

    const ficha = await analizarPropuesta({ nombre: archivo.name, tipo: archivo.type, datos }, p.id);
    const turno = await turnoEntrevista(ficha, [], null, p.id);
    const entrevista = [{ rol: "ia", texto: turno.mensaje }];
    await sb.from("proyecto").update({
      propuesta_path: ruta,
      ficha: turno.ficha,
      entrevista,
      nombre: turno.ficha.nombre_proyecto || archivo.name.replace(/\.[^.]+$/, ""),
      actualizado_en: new Date().toISOString(),
    }).eq("id", p.id);
    await bitacora(p.id, "estado", "Propuesta cargada; la IA abrió la entrevista.", u.id);
    return json({ id: p.id });
  });
}
