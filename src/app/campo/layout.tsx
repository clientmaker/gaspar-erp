import { redirect } from "next/navigation";
import { puede, usuarioActual } from "@/lib/supabase/server";
import Salir from "@/components/salir";
import Marca from "@/components/marca";

export const dynamic = "force-dynamic";

export default async function LayoutCampo({ children }: { children: React.ReactNode }) {
  const u = await usuarioActual();
  if (!u) redirect("/ingresar");
  if (!puede(u, "legalizar")) redirect("/panel");
  return (
    <div className="mx-auto min-h-dvh max-w-lg">
      <nav className="sticky top-0 z-10 flex items-center gap-3 bg-primario px-4 py-3 text-white">
        <Marca alto={24} />
        {u.rol !== "produccion" && <a href="/panel" className="text-sm uppercase tracking-[0.12em] text-white/80 no-underline hover:text-white">Panel</a>}
        <span className="ml-auto truncate text-sm text-white/80">{u.nombre.split(" ")[0]}</span>
        <Salir />
      </nav>
      <div className="p-4">{children}</div>
    </div>
  );
}
