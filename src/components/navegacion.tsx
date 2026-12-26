"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Building2, Camera, Clock, HandCoins, PiggyBank, FolderKanban, LayoutDashboard, Receipt, Settings, Truck, Users, ChartColumn, MessageSquareText, ListChecks, Activity } from "lucide-react";

const ICONOS = { tablero: LayoutDashboard, proyectos: FolderKanban, costos: Receipt, campo: Camera, configuracion: Settings, usuarios: Users, clientes: Building2, proveedores: Truck, cartera: HandCoins, horas: Clock, anticipos: PiggyBank, indicadores: ChartColumn, comentarios: MessageSquareText, trafico: ListChecks, actividad: Activity };
export type Enlace = { href: string; texto: string; icono: keyof typeof ICONOS; grupo?: "operacion" | "admin"; contador?: number };

// Menú lateral (en pantallas grandes) y barra desplazable (en el celular).
export default function Navegacion({ enlaces, horizontal }: { enlaces: Enlace[]; horizontal?: boolean }) {
  const ruta = usePathname();
  const activo = (h: string) => (h === "/panel" ? ruta === "/panel" : ruta.startsWith(h));
  const item = (e: Enlace) => {
    const Icono = ICONOS[e.icono];
    const on = activo(e.href);
    return (
      <Link
        key={e.href}
        href={e.href}
        prefetch
        aria-current={on ? "page" : undefined}
        className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors duration-150 text-sm font-medium no-underline transition-colors ${
          on ? "bg-white/[0.14] text-white shadow-[inset_0_1px_0_rgb(255_255_255/.14)]" : "text-white/75 hover:bg-white/[0.07] hover:text-white"
        } ${horizontal ? "shrink-0" : ""}`}
      >
        <Icono className={`size-[18px] ${on ? "text-[#c9a3f2]" : ""}`} />
        <span className="flex-1">{e.texto}</span>
        {!!e.contador && <span className="rounded-full bg-primario px-1.5 text-[0.7rem] font-bold text-white">{e.contador}</span>}
      </Link>
    );
  };
  if (horizontal) return <div className="flex gap-1 overflow-x-auto px-3 pb-3">{enlaces.map(item)}</div>;
  const operacion = enlaces.filter((e) => e.grupo !== "admin");
  const admin = enlaces.filter((e) => e.grupo === "admin");
  return (
    <nav className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">{operacion.map(item)}</div>
      {admin.length > 0 && (
        <div className="flex flex-col gap-1">
          <p className="px-3 pb-1 text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-white/55">Administración</p>
          {admin.map(item)}
        </div>
      )}
    </nav>
  );
}
