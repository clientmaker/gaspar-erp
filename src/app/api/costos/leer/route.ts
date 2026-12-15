import { conPermiso, error, json } from "@/lib/api";
import { leerSoporte } from "@/lib/ia/soporte";
import { categorias } from "@/lib/datos";

export const maxDuration = 60;

// La IA lee la foto del soporte para prellenar la legalización.
export async function POST(req: Request) {
  return conPermiso("legalizar", async () => {
    const f = await req.formData();
    const foto = f.get("soporte");
    if (!(foto instanceof File) || !(foto.type.startsWith("image/") || foto.type === "application/pdf")) return error("Adjunta la foto o el PDF del soporte.");
    const cats = await categorias();
    const lectura = await leerSoporte({ nombre: foto.name, tipo: foto.type, datos: Buffer.from(await foto.arrayBuffer()) }, cats.map((c) => c.nombre));
    const categoria_id = cats.find((c) => c.nombre === lectura.categoria)?.id ?? null;
    return json({ ...lectura, categoria_id });
  });
}
