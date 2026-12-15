import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { categorias } from "@/lib/datos";
import type { MiCosto } from "@/components/mis-legalizaciones";
import { sociosPosibles } from "@/lib/socio";
import { TIPOS_ANTICIPO } from "@/lib/anticipos";

// Lo que necesita la pantalla de legalizar: proyectos en producción, categorías y los gastos de la persona.
export async function datosLegalizar(usuarioId: string) {
  const sb = supabaseAdmin();
  const [{ data: proyectos }, cats, { data: mias }, { data: ants }, aprobadores] = await Promise.all([
    sb.from("proyecto").select("id, codigo, nombre").in("estado", ["aprobado", "ejecutado"]).order("fecha_inicio", { ascending: false }),
    categorias(),
    sb.from("costo").select("id, fecha, concepto, valor, estado, origen, motivo_rechazo, proyecto(nombre)").eq("registrado_por", usuarioId).neq("origen", "factura").order("creado_en", { ascending: false }).limit(30),
    sb.from("anticipo").select("id, numero, concepto, valor, proyecto_id, tipo").eq("usuario_id", usuarioId).eq("estado", "entregado").order("numero"),
    sociosPosibles(),
  ]);
  return {
    proyectos: (proyectos ?? []).map((p) => ({ id: p.id, nombre: [p.codigo, p.nombre].filter(Boolean).join(" · ") })),
    categorias: cats.map((c) => ({ id: c.id, nombre: c.nombre })),
    anticipos: (ants ?? []).map((a) => ({ id: a.id, proyecto_id: a.proyecto_id as string | null, nombre: `ANT-${String(a.numero).padStart(4, "0")} · ${a.concepto}`, cargo: a.tipo ? TIPOS_ANTICIPO[a.tipo]?.cargo ?? null : null })),
    aprobadores,
    mias: (mias ?? []).map((c): MiCosto => ({
      id: c.id, fecha: c.fecha, concepto: c.concepto, valor: +c.valor, estado: c.estado, origen: c.origen, motivo_rechazo: c.motivo_rechazo,
      proyecto: (c.proyecto as unknown as { nombre: string } | null)?.nombre ?? null,
    })),
  };
}
