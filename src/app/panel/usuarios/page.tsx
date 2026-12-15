import { redirect } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { puede, ROLES, usuarioActual } from "@/lib/supabase/server";
import Usuarios from "./usuarios";
import { Encabezado } from "@/components/ui";

export default async function PaginaUsuarios() {
  const u = (await usuarioActual())!;
  if (!puede(u, "gestionarUsuarios")) redirect("/panel");
  const { data } = await supabaseAdmin().from("usuario").select("id, nombre, correo, rol, documento, activo").order("nombre");
  return (
    <main className="entrada flex flex-col gap-6">
      <Encabezado titulo="Usuarios" detalle="Quién entra al sistema y qué puede hacer según su rol." />
      <Usuarios usuarios={data ?? []} roles={ROLES} yo={u.id} />
    </main>
  );
}
