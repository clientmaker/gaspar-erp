import { redirect } from "next/navigation";
import { puede, usuarioActual } from "@/lib/supabase/server";
import { Encabezado } from "@/components/ui";
import Conciliar from "./conciliar";

export default async function Conciliacion() {
  const u = await usuarioActual();
  if (!puede(u, "exportarSiigo")) redirect("/panel/costos");
  return (
    <main className="entrada flex flex-col gap-6">
      <Encabezado
        ruta={[{ href: "/panel/costos", texto: "Costos" }]}
        titulo="Conciliación contable"
        detalle="Compara el reporte del sistema contable por centro de costo con lo facturado y los costos aprobados de cada proyecto."
      />
      <Conciliar />
    </main>
  );
}
