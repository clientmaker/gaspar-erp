import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";
import type { Usuario } from "@/lib/supabase/server";

export type Socio = { id: string; nombre: string } | null;

// Socio líder del cliente del proyecto. Null si el cliente no tiene uno asignado.
export async function socioDeProyecto(proyectoId: string): Promise<Socio> {
  const { data } = await supabaseAdmin().from("proyecto").select("cliente:cliente_id(socio:socio_id(id, nombre))").eq("id", proyectoId).maybeSingle();
  const s = (data?.cliente as unknown as { socio: { id: string; nombre: string } | null } | null)?.socio;
  return s ?? null;
}

// Quién decide como socio: el socio líder del cliente; si el cliente no tiene, el gerente general.
// El administrador del sistema siempre puede, y queda en la bitácora con su nombre.
export function decideComoSocio(u: Pick<Usuario, "id" | "rol">, socio: Socio): boolean {
  if (u.rol === "admin") return true;
  return socio ? u.id === socio.id : u.rol === "gerente";
}

export const quienDecide = (socio: Socio) => (socio ? `${socio.nombre}, socio líder del cliente` : "el gerente general (el cliente no tiene socio líder asignado)");

// Personas que pueden ser socio líder: quienes revisan costos (para poder aprobar sobrecostos desde Costos).
export async function sociosPosibles(): Promise<{ id: string; nombre: string }[]> {
  const { data } = await supabaseAdmin().from("usuario").select("id, nombre").eq("activo", true).in("rol", ["admin", "gerente", "controller"]).order("nombre");
  return data ?? [];
}
