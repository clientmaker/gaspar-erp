import { redirect } from "next/navigation";
import { Encabezado } from "@/components/ui";
import TerceroForm from "@/components/tercero-form";
import { puede, usuarioActual } from "@/lib/supabase/server";
import { sociosPosibles } from "@/lib/socio";

export default async function NuevoCliente() {
  const u = await usuarioActual();
  if (!puede(u, "gestionarClientes")) redirect("/panel/clientes");
  return (
    <main className="entrada mx-auto flex max-w-3xl flex-col gap-6">
      <Encabezado ruta={[{ texto: "Clientes", href: "/panel/clientes" }, { texto: "Nuevo" }]} titulo="Nuevo cliente" />
      <TerceroForm tipo="cliente" socios={await sociosPosibles()} />
    </main>
  );
}
