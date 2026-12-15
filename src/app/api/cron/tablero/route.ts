import { env } from "@/lib/env";
import { generarTablero } from "@/lib/agente";
import { conPermiso, error, json } from "@/lib/api";

export const maxDuration = 120;

// Vercel Cron llama esta ruta cada madrugada con Authorization: Bearer <CRON_SECRET>.
export async function GET(req: Request) {
  if (!env.cronSecret || req.headers.get("authorization") !== `Bearer ${env.cronSecret}`) return error("No autorizado", 401);
  const r = await generarTablero();
  return json({ fecha: r.fecha, senales: r.senales.length });
}

// Regenerar a demanda desde el tablero.
export async function POST() {
  return conPermiso("verTablero", async () => {
    const r = await generarTablero();
    return json({ fecha: r.fecha, senales: r.senales.length });
  });
}
