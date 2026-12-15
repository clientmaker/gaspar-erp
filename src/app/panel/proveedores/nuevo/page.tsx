import { redirect } from "next/navigation";
import { Encabezado } from "@/components/ui";
import TerceroForm from "@/components/tercero-form";
import { puede, usuarioActual } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";

export default async function NuevoProveedor() {
  const u = await usuarioActual();
  if (!puede(u, "gestionarProveedores")) redirect("/panel/proveedores");
  const { data: cats } = await supabaseAdmin().from("categoria_proveedor").select("id, nombre").order("nombre");
  return (
    <main className="entrada mx-auto flex max-w-3xl flex-col gap-6">
      <Encabezado ruta={[{ texto: "Proveedores", href: "/panel/proveedores" }, { texto: "Nuevo" }]} titulo="Nuevo proveedor" />
      <TerceroForm tipo="proveedor" categorias={cats ?? []} />
    </main>
  );
}
