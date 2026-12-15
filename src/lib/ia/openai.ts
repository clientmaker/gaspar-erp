import "server-only";
import OpenAI from "openai";
import { env } from "@/lib/env";

let cliente: OpenAI | null = null;
export function openai(): OpenAI {
  if (!cliente) cliente = new OpenAI({ apiKey: env.openaiKey });
  return cliente;
}
