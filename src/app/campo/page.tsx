import { supabaseAdmin } from "@/lib/supabase/admin";
import { usuarioActual } from "@/lib/supabase/server";
import { categorias } from "@/lib/datos";
import { cop, fecha, ORIGENES } from "@/lib/formato";
import Legalizar from "./legalizar";

const ESTADO: Record<string, string> = { pendiente: "Por revisar", aprobado: "Aprobado", rechazado: "Rechazado" };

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
        <h2 className="font-semibold">Mis legalizaciones</h2>
        {!mias?.length ? <p className="mt-2 text-sm text-suave">Aún no has legalizado gastos.</p> : (
          <ul className="mt-2 flex flex-col gap-2">
            {mias.map((c) => (
              <li key={c.id} className="tarjeta p-3 text-sm">
                <div className="flex justify-between gap-2">
                  <span className="font-medium">{c.concepto}</span>
                  <span className="num font-semibold">{cop(+c.valor)}</span>
                </div>
                <div className="mt-1 flex justify-between gap-2 text-xs text-suave">
                  <span>{fecha(c.fecha)} · {ORIGENES[c.origen]} · {(c.proyecto as unknown as { nombre: string } | null)?.nombre}</span>
                  <span className={c.estado === "rechazado" ? "text-red-700" : c.estado === "aprobado" ? "text-green-700" : ""}>{ESTADO[c.estado]}</span>
                </div>
                {c.motivo_rechazo && <p className="mt-1 text-xs text-red-700">{c.motivo_rechazo}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
