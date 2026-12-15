import { redirect } from "next/navigation";
import { puede, usuarioActual } from "@/lib/supabase/server";
import Salir from "@/components/salir";

export const dynamic = "force-dynamic";

export default async function LayoutPanel({ children }: { children: React.ReactNode }) {
  const u = await usuarioActual();
  if (!u) redirect("/ingresar");
  if (u.rol === "produccion") redirect("/campo");
  return (
    <div className="min-h-dvh">
      <nav className="sticky top-0 z-10 flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-borde bg-superficie/95 px-4 py-3 backdrop-blur">
        <a href="/panel" className="font-bold text-primario no-underline">Gaspar</a>
        {puede(u, "verTablero") && <a href="/panel" className="text-sm text-texto">Tablero</a>}
        <a href="/panel/proyectos" className="text-sm text-texto">Proyectos</a>
        {(puede(u, "revisarCostos") || puede(u, "exportarSiigo")) && <a href="/panel/costos" className="text-sm text-texto">Costos y Siigo</a>}
        {puede(u, "legalizar") && <a href="/campo" className="text-sm text-texto">Legalizar</a>}
        {puede(u, "configurarSiigo") && <a href="/panel/configuracion" className="text-sm text-texto">Configuración</a>}
        {puede(u, "gestionarUsuarios") && <a href="/panel/usuarios" className="text-sm text-texto">Usuarios</a>}
        <span className="ml-auto text-sm text-suave">{u.nombre}</span>
        <Salir />
      </nav>
      <div className="mx-auto max-w-7xl p-4">{children}</div>
    </div>
  );
}
