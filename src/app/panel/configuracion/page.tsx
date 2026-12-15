import { redirect } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { puede, usuarioActual } from "@/lib/supabase/server";
import { categorias } from "@/lib/datos";
import { ORIGENES } from "@/lib/formato";
import Formulario from "./formulario";
import { Encabezado } from "@/components/ui";

export default async function Configuracion() {
  const u = (await usuarioActual())!;
  if (!puede(u, "configurarSiigo")) redirect("/panel");
  const [cats, { data: origenes }] = await Promise.all([
    categorias(),
    supabaseAdmin().from("config_siigo").select("origen, tipo_comprobante, cuenta_contrapartida").order("origen"),
  ]);
  return (
    <main className="entrada flex flex-col gap-6">
      <Encabezado titulo="Configuración contable" detalle="Cuentas contables que usa la exportación de comprobantes. Las define contabilidad." />
      <Formulario categorias={cats} origenes={(origenes ?? []).map((o) => ({ ...o, nombre: ORIGENES[o.origen] ?? o.origen }))} />
    </main>
  );
}
