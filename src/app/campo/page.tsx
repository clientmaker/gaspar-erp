import { usuarioActual } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { datosLegalizar } from "@/lib/datos-legalizar";
import { anticipos, codigoAnticipo } from "@/lib/anticipos-datos";
import { ACTIVIDADES } from "@/lib/horas";
import { hoyBogota } from "@/lib/formato";
import Legalizar from "@/components/legalizar";
import MisLegalizaciones from "@/components/mis-legalizaciones";
import { ListaAnticipos, SolicitarAnticipo } from "@/components/anticipos";
import Registro from "@/app/panel/horas/registro";

export default async function Campo() {
  const u = (await usuarioActual())!;
  const [d, mios, { data: activos }] = await Promise.all([
    datosLegalizar(u.id),
    anticipos({ usuarioId: u.id }),
    supabaseAdmin().from("proyecto").select("id, nombre, cliente(nombre)").in("estado", ["aprobado", "ejecutado"]).order("nombre"),
  ]);
  return (
    <main className="entrada flex flex-col gap-5">
      <h1 className="titulo text-xl">Legalizar un gasto</h1>
      <Legalizar proyectos={d.proyectos} categorias={d.categorias} sinDocumento={!u.documento} anticipos={d.anticipos} aprobadores={d.aprobadores} />
      <MisLegalizaciones costos={d.mias} />

      <h2 className="titulo mt-4 text-lg">Anticipos</h2>
      <section className="tarjeta p-4"><SolicitarAnticipo proyectos={d.proyectos} aprobadores={d.aprobadores.filter((x) => x.id !== u.id)} /></section>
      {mios.length > 0 && (
        <section className="tarjeta overflow-hidden">
          <ListaAnticipos filas={mios.slice(0, 10).map((a) => ({ ...a, codigo: codigoAnticipo(a.numero), mio: true }))} aprueba={false} entrega={false} verPersona={false} />
        </section>
      )}

      <h2 className="titulo mt-4 text-lg">Registrar horas</h2>
      <section className="tarjeta p-4">
        <Registro
          proyectos={(activos ?? []).map((p) => ({ id: p.id, nombre: p.nombre, cliente: (p.cliente as unknown as { nombre: string } | null)?.nombre ?? null }))}
          clientes={[]} actividades={ACTIVIDADES} hoy={hoyBogota()}
        />
      </section>
    </main>
  );
}
