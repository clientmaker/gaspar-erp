import { conSesion, json, leerJson } from "@/lib/api";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { enviarCorreo } from "@/lib/correo";
import { env } from "@/lib/env";
import { ROLES } from "@/lib/supabase/server";

// Registra que la persona abrió el sistema (una vez por sesión del navegador) y desde qué dispositivo.
export const POST = (req: Request) =>
  conSesion(async (u) => {
    const b = await leerJson<{ ancho?: number; alto?: number; ruta?: string }>(req);
    const ancho = Math.round(Number(b.ancho) || 0), alto = Math.round(Number(b.alto) || 0);
    const navegador = (req.headers.get("user-agent") ?? "").slice(0, 400);
    const tactil = /Mobi|Android|iPhone|iPad/i.test(navegador);
    const dispositivo = ancho && ancho < 768 ? "celular" : ancho && ancho < 1024 ? "tablet" : tactil && /iPad|Tablet/i.test(navegador) ? "tablet" : tactil && /Mobi|iPhone/i.test(navegador) ? "celular" : "computador";
    const bloqueado = ancho > 0 && ancho < 1024;
    const sb = supabaseAdmin();
    const { count } = await sb.from("ingreso").select("id", { count: "exact", head: true }).eq("usuario_id", u.id);
    await sb.from("ingreso").insert({ usuario_id: u.id, dispositivo, ancho: ancho || null, alto: alto || null, navegador, ruta: (b.ruta ?? "").slice(0, 300), bloqueado });
    // Primer ingreso de alguien que no es administrador: aviso por correo.
    if (!count && u.rol !== "admin") {
      let para = env.correoAlertas;
      if (!para) {
        const { data } = await sb.from("usuario").select("correo").eq("rol", "admin").eq("activo", true).limit(1);
        para = (data?.[0]?.correo as string | undefined) ?? "";
      }
      if (para) {
        const linea = `${u.nombre} (${ROLES[u.rol]}) entró al sistema por primera vez, desde ${dispositivo === "computador" ? "un computador" : `un ${dispositivo}`}${bloqueado ? " y vio el aviso de entrar desde un computador" : ""}.`;
        await enviarCorreo(para, `${u.nombre} entró al sistema`, `<p>${linea}</p><p><a href="${env.appUrl}/panel/actividad">Ver la actividad</a></p>`, `${linea}\n\nVer la actividad: ${env.appUrl}/panel/actividad`);
      }
    }
    return json({ ok: true });
  });
