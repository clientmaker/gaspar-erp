import { json } from "@/lib/api";
import { supabaseSesion } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";

// Temporal: mide cuánto tarda cada parte de una solicitud en el servidor.
export async function GET() {
  const t: Record<string, number> = {};
  let s = performance.now();
  const sb = await supabaseSesion();
  const { data } = await sb.auth.getClaims();
  t.sesion = performance.now() - s;
  if (!data?.claims?.sub) return json({ error: "sin sesión" }, 401);
  s = performance.now();
  await sb.from("usuario").select("id").eq("id", data.claims.sub).maybeSingle();
  t.usuario = performance.now() - s;
  s = performance.now();
  await supabaseAdmin().from("costo").select("id", { count: "exact", head: true });
  t.conteo = performance.now() - s;
  s = performance.now();
  await supabaseAdmin().from("proyecto").select("id, nombre, estado").limit(50);
  t.lista = performance.now() - s;
  s = performance.now();
  await Promise.all([1, 2, 3, 4, 5].map(() => supabaseAdmin().from("proyecto").select("id").limit(1)));
  t.cincoEnParalelo = performance.now() - s;
  return json({ region: process.env.VERCEL_REGION, ms: Object.fromEntries(Object.entries(t).map(([k, v]) => [k, Math.round(v)])) });
}
