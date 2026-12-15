import { redirect } from "next/navigation";
import { puede, usuarioActual } from "@/lib/supabase/server";
import Salir from "@/components/salir";

export const dynamic = "force-dynamic";

export default async function LayoutCampo({ children }: { children: React.ReactNode }) {
  const u = await usuarioActual();
  if (!u) redirect("/ingresar");
  if (!puede(u, "legalizar")) redirect("/panel");
  return (
    <div className="mx-auto min-h-dvh max-w-lg">
      <nav className="sticky top-0 z-10 flex items-center gap-3 border-b border-borde bg-superficie/95 px-4 py-3 backdrop-blur">
        <span className="font-bold text-primario">Gaspar · Legalizar</span>
        {u.rol !== "produccion" && <a href="/panel" className="text-sm">Panel</a>}
        <span className="ml-auto truncate text-sm text-suave">{u.nombre.split(" ")[0]}</span>
        <Salir />
      </nav>
      <div className="p-4">{children}</div>
    </div>
  );
}
