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
    <div className="min-h-dvh bg-fondo">
    <div className="mx-auto max-w-lg">
      <nav className="sticky top-0 z-10 flex items-center gap-3 bg-oscuro px-4 py-3 text-white shadow-lg shadow-oscuro/10">
        <Marca alto={24} />
        {u.rol !== "produccion" && <a href="/panel" className="text-sm uppercase tracking-[0.12em] text-white/80 no-underline hover:text-white">Panel</a>}
        <span className="ml-auto truncate text-sm text-white/80">{u.nombre.split(" ")[0]}</span>
        <Salir soloIcono />
      </nav>
      <div className="p-4 pb-10">{children}</div>
    </div>
    </div>
  );
}
