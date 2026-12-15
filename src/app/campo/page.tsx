import { usuarioActual } from "@/lib/supabase/server";
import { datosLegalizar } from "@/lib/datos-legalizar";
import Legalizar from "@/components/legalizar";
import MisLegalizaciones from "@/components/mis-legalizaciones";

export default async function Campo() {
  const u = (await usuarioActual())!;
  const d = await datosLegalizar(u.id);
  return (
    <main className="entrada flex flex-col gap-5">
      <h1 className="titulo text-xl">Legalizar un gasto</h1>
      <Legalizar proyectos={d.proyectos} categorias={d.categorias} sinDocumento={!u.documento} />
      <MisLegalizaciones costos={d.mias} />
    </main>
  );
}
