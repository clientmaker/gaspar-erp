import { supabaseAdmin } from "@/lib/supabase/admin";
import { usuarioActual } from "@/lib/supabase/server";
import { categorias } from "@/lib/datos";
import { cop, fecha, ORIGENES } from "@/lib/formato";
import Legalizar from "./legalizar";

const ESTADO: Record<string, [string, string]> = {
  pendiente: ["Por revisar", "etiqueta-azul"],
  aprobado: ["Aprobado", "etiqueta-verde"],
  rechazado: ["Rechazado", "etiqueta-gris"],
};

export default async function Campo() {
  const u = (await usuarioActual())!;
  const sb = supabaseAdmin();
  const [{ data: proyectos }, cats, { data: mias }] = await Promise.all([
    sb.from("proyecto").select("id, codigo, nombre").in("estado", ["aprobado", "ejecutado"]).order("fecha_inicio", { ascending: false }),
    categorias(),
    sb.from("costo").select("id, fecha, concepto, valor, estado, origen, motivo_rechazo, proyecto(nombre)").eq("registrado_por", u.id).neq("origen", "factura").order("creado_en", { ascending: false }).limit(30),
  ]);
  return (
    <main className="flex flex-col gap-5">
      <Legalizar
        proyectos={(proyectos ?? []).map((p) => ({ id: p.id, nombre: [p.codigo, p.nombre].filter(Boolean).join(" · ") }))}
        categorias={cats.map((c) => ({ id: c.id, nombre: c.nombre }))}
        sinDocumento={!u.documento}
      />
      <section>
        <h2 className="sobretitulo">Mis legalizaciones</h2>
        {!mias?.length ? <p className="tarjeta mt-2 p-4 text-center text-sm text-suave">Aún no has legalizado gastos. Cuando lo hagas, aquí verás si contabilidad los aprobó.</p> : (
          <ul className="mt-2 flex flex-col gap-2">
            {mias.map((c) => (
              <li key={c.id} className={`tarjeta p-4 text-sm ${c.estado === "rechazado" ? "border-l-4 border-l-error" : ""}`}>
                <div className="flex justify-between gap-2">
                  <span className="font-medium">{c.concepto}</span>
                  <span className="num font-semibold">{cop(+c.valor)}</span>
                </div>
                <div className="mt-2 flex items-center justify-between gap-2 text-xs text-suave">
                  <span>{fecha(c.fecha)} · {ORIGENES[c.origen]} · {(c.proyecto as unknown as { nombre: string } | null)?.nombre}</span>
                  <span className={`etiqueta shrink-0 ${ESTADO[c.estado]?.[1] ?? ""}`}>{ESTADO[c.estado]?.[0]}</span>
                </div>
                {c.motivo_rechazo && <p className="mt-2 rounded-md bg-error/10 px-2 py-1 text-xs text-error">Motivo: {c.motivo_rechazo}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
