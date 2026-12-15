import { redirect } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { puede, ROLES, usuarioActual } from "@/lib/supabase/server";
import Usuarios from "./usuarios";

export default async function PaginaUsuarios() {
  const u = (await usuarioActual())!;
  if (!puede(u, "gestionarUsuarios")) redirect("/panel");
  const { data } = await supabaseAdmin().from("usuario").select("id, nombre, correo, rol, documento, activo").order("nombre");
  return (
    <main className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">Usuarios</h1>
      <Usuarios usuarios={data ?? []} roles={ROLES} yo={u.id} />
    </main>
  );
}
