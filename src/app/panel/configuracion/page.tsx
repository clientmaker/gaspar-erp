import { redirect } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { puede, usuarioActual } from "@/lib/supabase/server";
import { categorias } from "@/lib/datos";
import { ORIGENES } from "@/lib/formato";
import Formulario from "./formulario";

export default async function Configuracion() {
  const u = (await usuarioActual())!;
  if (!puede(u, "configurarSiigo")) redirect("/panel");
  const [cats, { data: origenes }] = await Promise.all([
    categorias(),
    supabaseAdmin().from("config_siigo").select("origen, tipo_comprobante, cuenta_contrapartida").order("origen"),
  ]);
  return (
    <main className="flex flex-col gap-4">
      <header>
        <h1 className="text-2xl font-bold">Configuración contable</h1>
        <p className="text-sm text-suave">Cuentas de Siigo que usa la exportación de comprobantes. Las define contabilidad.</p>
      </header>
      <Formulario categorias={cats} origenes={(origenes ?? []).map((o) => ({ ...o, nombre: ORIGENES[o.origen] ?? o.origen }))} />
    </main>
  );
}
