import { conPermiso, error, json, leerJson, bitacora } from "@/lib/api";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { puede } from "@/lib/supabase/server";
import { anticipos, codigoAnticipo } from "@/lib/anticipos-datos";
import { cop } from "@/lib/formato";

// Aprobar o rechazar (controller), entregar y cerrar (contabilidad).
export async function PATCH(req: Request, ctx: { params: Promise<{ aid: string }> }) {
  return conPermiso("legalizar", async (u) => {
    const { aid } = await ctx.params;
    const b = await leerJson<{ accion?: string; motivo?: string; referencia?: string; nota?: string }>(req);
    const sb = supabaseAdmin();
    const { data: a } = await sb.from("anticipo").select("id, numero, estado, usuario_id, proyecto_id, valor").eq("id", aid).maybeSingle();
    if (!a) return error("No encontramos el anticipo. Recarga la página.", 404);
    const ahora = new Date().toISOString();
    const cod = codigoAnticipo(a.numero);
    const nota = (t: string) => (a.proyecto_id ? bitacora(a.proyecto_id, "anticipo", t, u.id) : Promise.resolve());

    switch (b.accion) {
      case "aprobar":
      case "rechazar": {
        if (!puede(u, "revisarCostos")) return error("Los anticipos los aprueba el controller.", 403);
        if (a.estado !== "solicitado") return error("Este anticipo ya no está por aprobar.", 409);
        if (a.usuario_id === u.id) return error("No puedes aprobar tu propio anticipo.", 403);
        if (b.accion === "rechazar" && !b.motivo?.trim()) return error("Escribe el motivo del rechazo para que la persona sepa qué ajustar.");
        await sb.from("anticipo").update(b.accion === "aprobar"
          ? { estado: "aprobado", aprobado_por: u.id, aprobado_en: ahora }
          : { estado: "rechazado", motivo_rechazo: b.motivo!.trim(), aprobado_por: u.id, aprobado_en: ahora }).eq("id", aid);
        await nota(`${u.nombre} ${b.accion === "aprobar" ? "aprobó" : "rechazó"} el anticipo ${cod} por ${cop(+a.valor)}.`);
        return json({ ok: true });
      }
      case "entregar": {
        if (!puede(u, "registrarFactura")) return error("La entrega la registra contabilidad.", 403);
        if (a.estado !== "aprobado") return error("Solo se entrega un anticipo aprobado.", 409);
        await sb.from("anticipo").update({ estado: "entregado", entregado_por: u.id, entregado_en: ahora, referencia_entrega: b.referencia?.trim() || null }).eq("id", aid);
        await nota(`Contabilidad entregó el anticipo ${cod} por ${cop(+a.valor)}.`);
        return json({ ok: true });
      }
      case "cerrar": {
        if (!puede(u, "registrarFactura")) return error("El cierre del anticipo lo hace contabilidad.", 403);
        if (a.estado !== "entregado") return error("Solo se cierra un anticipo entregado.", 409);
        const [x] = await anticipos({ usuarioId: a.usuario_id }).then((l) => l.filter((y) => y.id === aid));
        if (x?.cuenta.enRevision) return error("Hay gastos de este anticipo por revisar. Revísalos antes de cerrarlo.", 409);
        const detalle = x?.cuenta.porReintegrar ? `reintegro de ${cop(x.cuenta.porReintegrar)}` : x?.cuenta.aFavor ? `reembolso de ${cop(x.cuenta.aFavor)} a la persona` : "sin saldo";
        await sb.from("anticipo").update({ estado: "legalizado", legalizado_en: ahora, cierre_nota: [detalle, b.nota?.trim()].filter(Boolean).join(". ") }).eq("id", aid);
        await nota(`Contabilidad cerró el anticipo ${cod}: ${detalle}.`);
        return json({ ok: true });
      }
      case "cancelar": {
        if (a.usuario_id !== u.id || a.estado !== "solicitado") return error("Solo puedes cancelar tus solicitudes que aún no se aprueban.", 403);
        await sb.from("anticipo").delete().eq("id", aid);
        return json({ ok: true });
      }
    }
    return error("Acción no válida.");
  });
}
