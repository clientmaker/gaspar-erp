import "server-only";
import { openai } from "@/lib/ia/openai";
import { usoDeResponses } from "@/lib/ia/precios";
import { presupuestoAgotado, registrarConsumo } from "@/lib/ia/consumo";
import type { ResponseInputContent } from "openai/resources/responses/responses";

export class IaNoDisponible extends Error {}

// Llama al modelo con salida estructurada (JSON Schema estricto) y registra el consumo.
export async function pedirJson<T>(p: {
  canal: string;
  modelo: string;
  instrucciones: string;
  contenido: ResponseInputContent[];
  nombreEsquema: string;
  esquema: Record<string, unknown>;
  proyectoId?: string | null;
}): Promise<T> {
  if (await presupuestoAgotado()) throw new IaNoDisponible("Este mes ya se usó todo el presupuesto de IA. Habla con el administrador.");
  const r = await openai().responses.create({
    model: p.modelo,
    instructions: p.instrucciones,
    input: [{ role: "user", content: p.contenido }],
    text: { format: { type: "json_schema", name: p.nombreEsquema, schema: p.esquema, strict: true } },
  });
  await registrarConsumo({ canal: p.canal, modelo: p.modelo, uso: usoDeResponses(r.usage), proyectoId: p.proyectoId });
  return JSON.parse(r.output_text) as T;
}

// Texto libre (resumen del tablero).
export async function pedirTexto(p: { canal: string; modelo: string; instrucciones: string; texto: string }): Promise<string> {
  if (await presupuestoAgotado()) throw new IaNoDisponible("Este mes ya se usó todo el presupuesto de IA. Habla con el administrador.");
  const r = await openai().responses.create({ model: p.modelo, instructions: p.instrucciones, input: p.texto });
  await registrarConsumo({ canal: p.canal, modelo: p.modelo, uso: usoDeResponses(r.usage) });
  return r.output_text.trim();
}

// Archivo subido → contenido para el modelo (PDF como archivo, imágenes como imagen).
export function contenidoArchivo(nombre: string, tipo: string, datos: Buffer): ResponseInputContent {
  const b64 = datos.toString("base64");
  if (tipo.startsWith("image/")) return { type: "input_image", image_url: `data:${tipo};base64,${b64}`, detail: "high" };
  return { type: "input_file", filename: nombre, file_data: `data:${tipo || "application/pdf"};base64,${b64}` };
}
