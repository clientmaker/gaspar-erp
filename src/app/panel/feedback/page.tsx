import Link from "next/link";
import { redirect } from "next/navigation";
import { MessageSquareText } from "lucide-react";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { ROLES, usuarioActual, type Rol } from "@/lib/supabase/server";
import { Encabezado, Seccion, Vacio } from "@/components/ui";
import { fecha } from "@/lib/formato";
import { TIPOS_FEEDBACK, type TipoFeedback } from "@/lib/gasparin/servidor";
import Revisado from "./revisado";

export const dynamic = "force-dynamic";

const NOMBRES_RUTA: [RegExp, string][] = [
  [/^\/panel\/proyectos\/nueva/, "Nueva propuesta"],
  [/^\/panel\/proyectos\/[^/?]+/, "Proyecto"],
  [/^\/panel\/proyectos/, "Proyectos"],
  [/^\/panel\/costos\/cierre-mensual/, "Cierre del mes"],
  [/^\/panel\/costos\/conciliacion/, "Conciliación"],
  [/^\/panel\/costos/, "Costos"],
  [/^\/panel\/cartera/, "Cartera"],
  [/^\/panel\/anticipos/, "Anticipos"],
  [/^\/panel\/legalizar/, "Legalizar gasto"],
  [/^\/panel\/horas/, "Horas"],
  [/^\/panel\/clientes/, "Clientes"],
  [/^\/panel\/proveedores/, "Proveedores"],
  [/^\/panel\/indicadores/, "Indicadores"],
  [/^\/panel\/sistema/, "Configuración del sistema"],
  [/^\/panel\/?$/, "Tablero"],
];
const pantalla = (r: string | null) => (r ? NOMBRES_RUTA.find(([re]) => re.test(r))?.[1] ?? r : "—");

export default async function Comentarios({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  const u = (await usuarioActual())!;
  if (u.rol !== "admin") redirect("/panel");
  const { ver } = await searchParams;
  const todos = ver === "todos";
  let q = supabaseAdmin().from("feedback").select("id, tipo, texto, ruta, revisado, creado_en, usuario(nombre, rol)").order("creado_en", { ascending: false }).limit(300);
  if (!todos) q = q.eq("revisado", false);
  const { data } = await q;
  const filas = (data ?? []) as unknown as { id: string; tipo: TipoFeedback; texto: string; ruta: string | null; revisado: boolean; creado_en: string; usuario: { nombre: string; rol: Rol } | null }[];
  return (
    <main className="entrada flex flex-col gap-6">
      <Encabezado titulo="Comentarios" detalle="Lo que los usuarios le dicen a Gasparín o dejan con el botón de comentario. Cada uno también te llega por correo." />
      <nav className="segmento self-start" aria-label="Filtro">
        <Link href="?" aria-current={!todos ? "page" : undefined}>Sin revisar</Link>
        <Link href="?ver=todos" aria-current={todos ? "page" : undefined}>Todos</Link>
      </nav>
      <Seccion titulo={todos ? "Todos los comentarios" : "Por revisar"} sinRelleno>
        {!filas.length ? (
          <Vacio icono={MessageSquareText} titulo={todos ? "Todavía no hay comentarios" : "Nada por revisar"} texto="Los comentarios aparecen aquí apenas alguien los deja." />
        ) : (
          <ul className="divide-y divide-borde/70">
            {filas.map((f) => (
              <li key={f.id} className="flex flex-wrap items-start gap-4 px-5 py-4">
                <div className="min-w-0 flex-1">
                  <p className="mb-1 flex flex-wrap items-center gap-2 text-xs text-suave">
                    <span className={`etiqueta ${f.tipo === "error" ? "etiqueta-morado" : f.tipo === "idea" ? "etiqueta-verde" : f.tipo === "duda" ? "etiqueta-azul" : "etiqueta-gris"}`}>{TIPOS_FEEDBACK[f.tipo]}</span>
                    <span>{f.usuario?.nombre ?? "Usuario eliminado"}{f.usuario ? ` · ${ROLES[f.usuario.rol]}` : ""}</span>
                    <span>· {fecha(f.creado_en)}</span>
                    {f.ruta && <span>· <Link href={f.ruta}>{pantalla(f.ruta)}</Link></span>}
                  </p>
                  <p className="whitespace-pre-line">{f.texto}</p>
                </div>
                <Revisado id={f.id} inicial={f.revisado} />
              </li>
            ))}
          </ul>
        )}
      </Seccion>
    </main>
  );
}
