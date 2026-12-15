import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";

let cliente: SupabaseClient | null = null;

// Cliente con service role: solo en el servidor, para el flujo del visitante y tareas internas.
export function supabaseAdmin(): SupabaseClient {
  if (!cliente) {
    cliente = createClient(env.supabaseUrl, env.supabaseServiceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return cliente;
}
