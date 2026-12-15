import { redirect } from "next/navigation";
import { puede, usuarioActual } from "@/lib/supabase/server";
import { datosLegalizar } from "@/lib/datos-legalizar";
import Legalizar from "@/components/legalizar";
import MisLegalizaciones from "@/components/mis-legalizaciones";
import { Encabezado } from "@/components/ui";

export default async function PaginaLegalizar() {
  const u = (await usuarioActual())!;
  if (!puede(u, "legalizar")) redirect("/panel");
  const d = await datosLegalizar(u.id);
  return (
    <main className="entrada flex flex-col gap-6">
      <Encabezado titulo="Legalizar gasto" detalle="Adjunta la factura o el recibo. La IA llena los datos y tú los revisas antes de enviarlos a contabilidad." />
      <Legalizar escritorio proyectos={d.proyectos} categorias={d.categorias} sinDocumento={!u.documento} anticipos={d.anticipos} aprobadores={d.aprobadores} />
      <MisLegalizaciones costos={d.mias} />
    </main>
  );
}
