import Link from "next/link";
import type { LucideIcon } from "lucide-react";

// Piezas visuales comunes del panel.

export function Encabezado({ ruta, titulo, detalle, acciones }: {
  ruta?: { texto: string; href?: string }[]; titulo: React.ReactNode; detalle?: React.ReactNode; acciones?: React.ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {ruta && (
          <nav className="mb-1 flex flex-wrap items-center gap-1.5 text-xs font-medium text-suave">
            {ruta.map((r, i) => (
              <span key={i} className="flex items-center gap-1.5">
                {i > 0 && <span className="text-borde">/</span>}
                {r.href ? <Link href={r.href} className="text-suave no-underline hover:text-primario">{r.texto}</Link> : r.texto}
              </span>
            ))}
          </nav>
        )}
        <h1 className="titulo text-[1.75rem] leading-tight">{titulo}</h1>
        {detalle && <div className="mt-1 text-sm text-suave">{detalle}</div>}
      </div>
      {acciones && <div className="flex flex-wrap items-center gap-2">{acciones}</div>}
    </header>
  );
}

const TONOS = {
  morado: "bg-primario/10 text-primario",
  azul: "bg-azul/15 text-[#0b6a87]",
  verde: "bg-verde/20 text-acento",
  ambar: "bg-alerta/10 text-alerta",
  oscuro: "bg-oscuro/10 text-oscuro",
} as const;
export type Tono = keyof typeof TONOS;

export function Indicador({ icono: Icono, titulo, valor, detalle, tono = "morado", href }: {
  icono: LucideIcon; titulo: string; valor: string; detalle?: string; tono?: Tono; href?: string;
}) {
  const cuerpo = (
    <>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[0.8rem] font-semibold text-suave">{titulo}</p>
        <span className={`grid size-8 place-items-center rounded-lg ${TONOS[tono]}`}><Icono className="size-4" /></span>
      </div>
      <p className="cifra mt-3 text-[1.9rem] leading-none">{valor}</p>
      {detalle && <p className="mt-2 text-xs text-suave">{detalle}</p>}
    </>
  );
  return href ? (
    <Link href={href} className="tarjeta block p-5 text-texto no-underline transition-shadow hover:shadow-md">{cuerpo}</Link>
  ) : (
    <div className="tarjeta p-5">{cuerpo}</div>
  );
}

export function Vacio({ icono: Icono, titulo, texto, accion }: { icono: LucideIcon; titulo: string; texto?: string; accion?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <span className="grid size-12 place-items-center rounded-2xl bg-primario/10 text-primario"><Icono className="size-6" /></span>
      <p className="mt-4 font-semibold">{titulo}</p>
      {texto && <p className="mt-1 max-w-sm text-sm text-suave">{texto}</p>}
      {accion && <div className="mt-5">{accion}</div>}
    </div>
  );
}

export function Seccion({ titulo, detalle, acciones, children, sinRelleno }: {
  titulo: React.ReactNode; detalle?: React.ReactNode; acciones?: React.ReactNode; children: React.ReactNode; sinRelleno?: boolean;
}) {
  return (
    <section className="tarjeta overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-borde px-5 py-4">
        <div>
          <h2 className="font-bold">{titulo}</h2>
          {detalle && <p className="text-xs text-suave">{detalle}</p>}
        </div>
        {acciones && <div className="flex flex-wrap items-center gap-2">{acciones}</div>}
      </div>
      <div className={sinRelleno ? "" : "p-5"}>{children}</div>
    </section>
  );
}
