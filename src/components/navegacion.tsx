"use client";

import { usePathname } from "next/navigation";
import { Camera, FolderKanban, LayoutDashboard, Receipt, Settings, Users } from "lucide-react";

const ICONOS = { tablero: LayoutDashboard, proyectos: FolderKanban, costos: Receipt, campo: Camera, configuracion: Settings, usuarios: Users };
export type Enlace = { href: string; texto: string; icono: keyof typeof ICONOS };

// Menú del panel: íconos de línea como los de gaspar.com.co, el activo subrayado.
export default function Navegacion({ enlaces }: { enlaces: Enlace[] }) {
  const ruta = usePathname();
  const activo = (h: string) => (h === "/panel" ? ruta === "/panel" : ruta.startsWith(h));
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
      {enlaces.map((e) => {
        const Icono = ICONOS[e.icono];
        return (
          <a
            key={e.href}
            href={e.href}
            className={`inline-flex items-center gap-1.5 border-b-2 pb-0.5 text-sm uppercase tracking-[0.12em] no-underline ${activo(e.href) ? "border-white text-white" : "border-transparent text-white/70 hover:text-white"}`}
          >
            <Icono className="ico" /> {e.texto}
          </a>
        );
      })}
    </div>
  );
}
