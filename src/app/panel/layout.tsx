import Link from "next/link";
import { redirect } from "next/navigation";
import { puede, ROLES, usuarioActual } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { hoyBogota } from "@/lib/formato";
import Salir from "@/components/salir";
import { Monitor, Settings2 } from "lucide-react";
import Marca from "@/components/marca";
import Navegacion, { type Enlace } from "@/components/navegacion";
import Gasparin from "@/components/gasparin";
import RegistroIngreso from "@/components/registro-ingreso";

export const dynamic = "force-dynamic";

export default async function LayoutPanel({ children }: { children: React.ReactNode }) {
  const u = await usuarioActual();
  if (!u) redirect("/ingresar");
  if (u.rol === "produccion") redirect("/campo");
  const revisa = puede(u, "revisarCostos");
  const sb = supabaseAdmin();
  const cero = Promise.resolve({ count: 0 });
  const [{ count: pendientes }, { count: porEmitir }, { count: porAprobarAnt }, { count: sinRevisar }, { count: misVencidas }] = await Promise.all([
    revisa ? sb.from("costo").select("id", { count: "exact", head: true }).eq("estado", "pendiente") : cero,
    puede(u, "facturarCliente") ? sb.from("factura_cliente").select("id", { count: "exact", head: true }).eq("estado", "solicitada") : cero,
    revisa ? sb.from("anticipo").select("id", { count: "exact", head: true }).eq("estado", "solicitado").neq("usuario_id", u.id) : cero,
    u.rol === "admin" ? sb.from("feedback").select("id", { count: "exact", head: true }).eq("revisado", false) : cero,
    sb.from("trafico_tarea").select("id", { count: "exact", head: true }).eq("responsable_id", u.id).neq("estado", "lista").lte("fecha_entrega", hoyBogota()),
  ]);
  const enlaces: Enlace[] = [
    ...(puede(u, "verTablero") ? [{ href: "/panel", texto: "Tablero", icono: "tablero" as const }] : []),
    ...(puede(u, "verIndicadores") ? [{ href: "/panel/indicadores", texto: "Indicadores", icono: "indicadores" as const }] : []),
    { href: "/panel/proyectos", texto: "Proyectos", icono: "proyectos" },
    ...(puede(u, "verTrafico") ? [{ href: "/panel/trafico", texto: "Tráfico", icono: "trafico" as const, contador: misVencidas ?? 0 }] : []),
    ...(revisa || puede(u, "exportarSiigo") ? [{ href: "/panel/costos", texto: "Costos", icono: "costos" as const, contador: pendientes ?? 0 }] : []),
    ...(puede(u, "solicitarFactura") ? [{ href: "/panel/cartera", texto: "Cartera", icono: "cartera" as const, contador: porEmitir ?? 0 }] : []),
    ...(puede(u, "verTerceros") ? [
      { href: "/panel/clientes", texto: "Clientes", icono: "clientes" as const },
      { href: "/panel/proveedores", texto: "Proveedores", icono: "proveedores" as const },
    ] : []),
    ...(puede(u, "registrarHoras") ? [{ href: "/panel/horas", texto: "Horas", icono: "horas" as const }] : []),
    ...(puede(u, "legalizar") || puede(u, "registrarFactura") ? [{ href: "/panel/anticipos", texto: "Anticipos", icono: "anticipos" as const, contador: porAprobarAnt ?? 0 }] : []),
    ...(puede(u, "legalizar") ? [{ href: "/panel/legalizar", texto: "Legalizar gasto", icono: "campo" as const }] : []),
    ...(puede(u, "configurarSiigo") ? [{ href: "/panel/configuracion", texto: "Configuración contable", icono: "configuracion" as const, grupo: "admin" as const }] : []),
    ...(puede(u, "gestionarUsuarios") ? [{ href: "/panel/usuarios", texto: "Usuarios", icono: "usuarios" as const, grupo: "admin" as const }] : []),
    ...(u.rol === "admin" ? [{ href: "/panel/actividad", texto: "Actividad", icono: "actividad" as const, grupo: "admin" as const }] : []),
    ...(u.rol === "admin" ? [{ href: "/panel/feedback", texto: "Comentarios", icono: "comentarios" as const, grupo: "admin" as const, contador: sinRevisar ?? 0 }] : []),
  ];
  const iniciales = u.nombre.split(" ").filter(Boolean).slice(0, 2).map((x) => x[0]).join("").toUpperCase();
  return (
    <>
    <RegistroIngreso />
    {/* Por ahora el sistema solo se abre en computador: en pantallas pequeñas se muestra este aviso y nada más. */}
    <div className="solo-computador fixed inset-0 z-[100] hidden flex-col items-center justify-center gap-6 px-8 text-center text-white">
      <div className="flex justify-center"><Marca alto={30} /></div>
      <Monitor className="size-14 text-white/80" aria-hidden />
      <div className="max-w-sm">
        <h1 className="text-2xl font-semibold tracking-tight">Ábrelo desde un computador</h1>
        <p className="mt-3 text-white/75">Por ahora el sistema solo está disponible en computador. Entra desde tu computador con el mismo correo para ver la presentación y empezar a usarlo.</p>
      </div>
      <p className="text-sm font-semibold text-white/90">gaspar.clientmaker.co</p>
      <Salir />
    </div>
    <div className="app-computador min-h-dvh lg:grid lg:grid-cols-[17rem_1fr]">
      <aside id="menu-principal" className="vidrio-oscuro sticky top-0 z-20 rounded-b-[20px] lg:top-3 lg:m-3 lg:h-[calc(100dvh-1.5rem)] lg:overflow-y-auto lg:rounded-[24px]">
        <div className="flex items-center justify-between px-5 py-4 lg:py-6">
          <Link href="/panel" className="no-underline"><Marca alto={26} /></Link>
          <div className="lg:hidden"><Salir /></div>
        </div>
        <div className="lg:hidden"><Navegacion enlaces={enlaces} horizontal /></div>
        <div className="hidden px-3 lg:block"><Navegacion enlaces={enlaces} /></div>
        <div className="absolute inset-x-0 bottom-0 hidden border-t border-white/10 p-4 lg:block">
          <div className="flex items-center gap-3">
            <span className="grid size-9 place-items-center rounded-full bg-gradient-to-br from-[#a35ae8] to-primario text-xs font-bold shadow-[inset_0_1px_0_rgb(255_255_255/.35)]">{iniciales}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{u.nombre}</p>
              <p className="truncate text-xs text-white/65">{ROLES[u.rol]}</p>
            </div>
            {puede(u, "configurarSistema") && (
              <Link href="/panel/sistema" title="Configuración del sistema" aria-label="Configuración del sistema" className="rounded-lg p-1.5 text-white/60 no-underline transition-colors hover:bg-white/10 hover:text-white"><Settings2 className="size-4" /></Link>
            )}
            <Salir soloIcono />
          </div>
        </div>
      </aside>
      <div id="contenido" className="min-w-0 transition-[padding] duration-300">
        <div className="mx-auto max-w-[88rem] px-4 py-6 md:px-8 md:py-8 lg:pl-5">{children}</div>
      </div>
      <Gasparin />
    </div>
    </>
  );
}
