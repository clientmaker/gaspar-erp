import { redirect } from "next/navigation";
import { puede, usuarioActual } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { configSistema } from "@/lib/config";
import { fecha } from "@/lib/formato";
import { Encabezado } from "@/components/ui";
import Formulario from "./formulario";


export default async function Sistema() {
  const u = (await usuarioActual())!;
  if (!puede(u, "configurarSistema")) redirect("/panel");
  const cfg = await configSistema();
  const { data: quien } = cfg.actualizado_por
    ? await supabaseAdmin().from("usuario").select("nombre").eq("id", cfg.actualizado_por).maybeSingle()
    : { data: null };
  return (
    <main className="entrada flex flex-col gap-6">
      <Encabezado
        titulo="Configuración del sistema"
        detalle={`Reglas de margen, sobrecosto y alertas. Solo las ven el administrador y el gerente general.${quien ? ` Último cambio: ${quien.nombre}, ${fecha(cfg.actualizado_en)}.` : ""}`}
      />
      <Formulario inicial={cfg} />
    </main>
  );
}
