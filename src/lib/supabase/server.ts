import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { env } from "@/lib/env";

// Cliente con la sesión del usuario: respeta RLS.
export async function supabaseSesion() {
  const store = await cookies();
  return createServerClient(env.supabaseUrl, env.supabaseAnonKey, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (lista) => {
        try {
          lista.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // En Server Components no se pueden escribir cookies; el middleware las refresca.
        }
      },
    },
  });
}

export type Rol = "admin" | "controller" | "comercial" | "produccion" | "contabilidad";
export type Usuario = { id: string; correo: string; nombre: string; rol: Rol; documento: string | null };

export async function usuarioActual(): Promise<Usuario | null> {
  const sb = await supabaseSesion();
  const { data: auth } = await sb.auth.getUser();
  if (!auth.user) return null;
  const { data } = await sb.from("usuario").select("id, correo, nombre, rol, documento, activo").eq("id", auth.user.id).maybeSingle();
  if (!data || !data.activo) return null;
  return { id: data.id, correo: data.correo, nombre: data.nombre, rol: data.rol, documento: data.documento };
}

export const ROLES: Record<Rol, string> = {
  admin: "Administrador",
  controller: "Controller",
  comercial: "Comercial",
  produccion: "Producción en campo",
  contabilidad: "Contabilidad",
};

// Qué puede hacer cada rol.
const PERMISOS = {
  crearPropuesta: ["admin", "controller", "comercial"],
  editarPresupuesto: ["admin", "controller", "comercial"],
  aprobarProyecto: ["admin", "controller"],
  cambiarEstado: ["admin", "controller", "comercial"],
  registrarFactura: ["admin", "controller", "contabilidad"],
  revisarCostos: ["admin", "controller"],
  legalizar: ["admin", "controller", "comercial", "produccion"],
  exportarSiigo: ["admin", "controller", "contabilidad"],
  configurarSiigo: ["admin", "contabilidad"],
  verTablero: ["admin", "controller"],
  gestionarUsuarios: ["admin"],
  verPresupuesto: ["admin", "controller", "comercial", "contabilidad"],
} satisfies Record<string, Rol[]>;

export type Permiso = keyof typeof PERMISOS;
export const puede = (u: Usuario | null, p: Permiso) => !!u && (PERMISOS[p] as Rol[]).includes(u.rol);
