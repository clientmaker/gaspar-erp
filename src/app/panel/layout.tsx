import { redirect } from "next/navigation";
import { puede, usuarioActual } from "@/lib/supabase/server";
import Salir from "@/components/salir";
import Marca from "@/components/marca";
import Navegacion, { type Enlace } from "@/components/navegacion";

export const dynamic = "force-dynamic";

export default async function LayoutPanel({ children }: { children: React.ReactNode }) {
  const u = await usuarioActual();
  if (!u) redirect("/ingresar");
  if (u.rol === "produccion") redirect("/campo");
  const enlaces: Enlace[] = [
    ...(puede(u, "verTablero") ? [{ href: "/panel", texto: "Tablero", icono: "tablero" as const }] : []),
    { href: "/panel/proyectos", texto: "Proyectos", icono: "proyectos" },
    ...(puede(u, "revisarCostos") || puede(u, "exportarSiigo") ? [{ href: "/panel/costos", texto: "Costos y Siigo", icono: "costos" as const }] : []),
    ...(puede(u, "legalizar") ? [{ href: "/campo", texto: "Legalizar", icono: "campo" as const }] : []),
    ...(puede(u, "configurarSiigo") ? [{ href: "/panel/configuracion", texto: "Configuración", icono: "configuracion" as const }] : []),
    ...(puede(u, "gestionarUsuarios") ? [{ href: "/panel/usuarios", texto: "Usuarios", icono: "usuarios" as const }] : []),
  ];
  return (
    <div className="min-h-dvh">
      <nav className="sticky top-0 z-10 bg-primario text-white shadow-sm">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-8 gap-y-3 px-4 py-4">
          <a href="/panel" className="no-underline"><Marca /></a>
          <Navegacion enlaces={enlaces} />
          <div className="ml-auto flex items-center gap-4">
            <span className="text-sm text-white/80">{u.nombre}</span>
            <Salir />
          </div>
        </div>
      </nav>
      <div className="mx-auto max-w-7xl p-4 md:p-6">{children}</div>
    </div>
  );
}
