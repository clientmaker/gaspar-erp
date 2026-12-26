import Link from "next/link";
import { redirect } from "next/navigation";
import { Activity, LogIn, MessageSquareText, MessagesSquare, PlayCircle } from "lucide-react";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { ROLES, usuarioActual, type Rol } from "@/lib/supabase/server";
import { Encabezado, Indicador, Seccion, Vacio } from "@/components/ui";
import { estadoGasparin } from "@/lib/gasparin/servidor";

export const dynamic = "force-dynamic";

type Ingreso = { usuario_id: string; dispositivo: string; ancho: number | null; bloqueado: boolean; creado_en: string };
type Msg = { usuario_id: string; rol: "usuario" | "gasparin"; texto: string; ruta: string | null; tipo: string; pantalla: string | null; creado_en: string };

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
const hora = (v: string) =>
  new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(new Date(v));

export default async function Actividad() {
  const u = (await usuarioActual())!;
  if (u.rol !== "admin") redirect("/panel");
  const sb = supabaseAdmin();
  const [{ data: us }, { data: ing }, { data: msgs }, { data: recs }, { data: fb }, pres] = await Promise.all([
    sb.from("usuario").select("id, nombre, rol").eq("activo", true).neq("rol", "produccion").order("nombre"),
    sb.from("ingreso").select("usuario_id, dispositivo, ancho, bloqueado, creado_en").order("creado_en", { ascending: false }).limit(2000),
    sb.from("gasparin_mensaje").select("usuario_id, rol, texto, ruta, tipo, pantalla, creado_en").order("id").limit(5000),
    sb.from("gasparin_recorrido").select("usuario_id, paso, estado, actualizado_en").eq("recorrido", "presentacion"),
    sb.from("feedback").select("usuario_id"),
    estadoGasparin(u),
  ]);
  const totalPasos = pres.recorridos.presentacion?.pasos.length ?? 0;
  const ingresos = (ing ?? []) as Ingreso[];
  const mensajes = (msgs ?? []) as Msg[];
  // Los demás primero; el administrador al final.
  const usuarios = ((us ?? []) as { id: string; nombre: string; rol: Rol }[]).sort((a, b) => Number(a.rol === "admin") - Number(b.rol === "admin"));
  const nombre = (id: string) => usuarios.find((x) => x.id === id)?.nombre ?? "—";
  const pantalla = (clave: string | null) => clave ?? "";

  return (
    <main className="entrada flex flex-col gap-6">
      <Encabezado titulo="Actividad" detalle="Quién ha entrado, cómo va con la presentación y todo lo que ha hablado con Gasparín. Los comentarios sueltos están en Comentarios." />
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Indicador icono={LogIn} titulo="Ingresos" valor={String(ingresos.length)} detalle={plural(new Set(ingresos.map((i) => i.usuario_id)).size, "persona", "personas")} />
        <Indicador icono={PlayCircle} tono="azul" titulo="Presentación terminada" valor={String((recs ?? []).filter((r) => r.estado === "terminado").length)} detalle={`de ${usuarios.length} usuarios`} />
        <Indicador icono={MessagesSquare} tono="verde" titulo="Mensajes a Gasparín" valor={String(mensajes.filter((m) => m.rol === "usuario").length)} />
        <Indicador icono={MessageSquareText} tono="ambar" titulo="Comentarios" valor={String((fb ?? []).length)} href="/panel/feedback?ver=todos" />
      </div>

      {usuarios.map((x) => {
        const suyos = ingresos.filter((i) => i.usuario_id === x.id);
        const conv = mensajes.filter((m) => m.usuario_id === x.id);
        const rec = (recs ?? []).find((r) => r.usuario_id === x.id);
        const comentarios = (fb ?? []).filter((f) => f.usuario_id === x.id).length;
        const dispositivos = Object.entries(suyos.reduce<Record<string, number>>((acc, i) => ({ ...acc, [i.dispositivo]: (acc[i.dispositivo] ?? 0) + 1 }), {}));
        const presentacion = !rec ? "Sin empezar" : rec.estado === "terminado" ? "Terminada" : rec.estado === "descartado" ? `La dejó en el capítulo ${rec.paso + 1} de ${totalPasos}` : `Va en el capítulo ${rec.paso + 1} de ${totalPasos}`;
        return (
          <Seccion key={x.id} titulo={`${x.nombre} · ${ROLES[x.rol]}`} detalle={suyos[0] ? `Último ingreso: ${hora(suyos[0].creado_en)}` : "Todavía no ha entrado"}>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm md:grid-cols-4">
              <div><dt className="text-xs text-suave">Ingresos</dt><dd className="font-semibold">{suyos.length}{dispositivos.length ? ` · ${dispositivos.map(([d, n]) => `${n} ${d}`).join(", ")}` : ""}</dd></div>
              <div><dt className="text-xs text-suave">Primer ingreso</dt><dd className="font-semibold">{suyos.length ? hora(suyos[suyos.length - 1].creado_en) : "—"}</dd></div>
              <div><dt className="text-xs text-suave">Presentación</dt><dd className="font-semibold">{presentacion}</dd></div>
              <div><dt className="text-xs text-suave">Comentarios</dt><dd className="font-semibold">{comentarios}</dd></div>
            </dl>
            {suyos.some((i) => i.bloqueado) && <p className="mt-3 text-sm text-alerta">Intentó entrar {plural(suyos.filter((i) => i.bloqueado).length, "vez", "veces")} desde una pantalla pequeña y vio el aviso de usar computador.</p>}
            {conv.length > 0 ? (
              <details className="mt-4">
                <summary className="cursor-pointer text-sm font-semibold text-primario">Conversación con Gasparín ({plural(conv.length, "mensaje", "mensajes")})</summary>
                <ol className="mt-3 flex max-h-[32rem] flex-col gap-2 overflow-y-auto">
                  {conv.map((m, i) => (
                    <li key={i} className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${m.rol === "usuario" ? "self-end bg-primario/10" : "self-start bg-black/[0.04]"}`}>
                      <p className="mb-0.5 text-[11px] text-suave">
                        {m.rol === "usuario" ? x.nombre.split(" ")[0] : "Gasparín"} · {hora(m.creado_en)}
                        {m.tipo === "pregunta" && ` · pregunta sobre ${pantalla(m.pantalla)}`}
                        {m.tipo === "comentario" && " · comentario"}
                        {m.ruta && <> · <Link href={m.ruta}>{m.ruta.replace(/^\/panel/, "") || "/"}</Link></>}
                      </p>
                      <p className="whitespace-pre-line">{m.texto}</p>
                    </li>
                  ))}
                </ol>
              </details>
            ) : (
              <p className="mt-4 text-sm text-suave">Todavía no ha hablado con Gasparín.</p>
            )}
          </Seccion>
        );
      })}

      <Seccion titulo="Últimos ingresos" sinRelleno>
        {!ingresos.length ? (
          <Vacio icono={Activity} titulo="Nadie ha entrado todavía" texto="Cada ingreso aparece aquí con el dispositivo." />
        ) : (
          <table className="tabla tabla-compacta">
            <thead><tr><th>Cuándo</th><th>Quién</th><th>Dispositivo</th><th>Ancho de pantalla</th></tr></thead>
            <tbody>
              {ingresos.slice(0, 50).map((i, n) => (
                <tr key={n}>
                  <td>{hora(i.creado_en)}</td>
                  <td>{nombre(i.usuario_id)}</td>
                  <td>{i.dispositivo}{i.bloqueado ? " · vio el aviso" : ""}</td>
                  <td>{i.ancho ? `${i.ancho} px` : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Seccion>
    </main>
  );
}
