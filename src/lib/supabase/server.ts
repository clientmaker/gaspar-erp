import "server-only";
import { cache } from "react";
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

export type Rol = "admin" | "gerente" | "controller" | "comercial" | "produccion" | "contabilidad";
export type Usuario = { id: string; correo: string; nombre: string; rol: Rol; documento: string | null };

// Valida la sesión con la firma del token (sin ir al servidor de autenticación) y lee el usuario una sola vez por solicitud.
export const usuarioActual = cache(async (): Promise<Usuario | null> => {
  const sb = await supabaseSesion();
  const { data: claims } = await sb.auth.getClaims();
  const id = claims?.claims?.sub;
  if (!id) return null;
  const { data } = await sb.from("usuario").select("id, correo, nombre, rol, documento, activo").eq("id", id).maybeSingle();
  if (!data || !data.activo) return null;
  return { id: data.id, correo: data.correo, nombre: data.nombre, rol: data.rol, documento: data.documento };
});

export const ROLES: Record<Rol, string> = {
  admin: "Administrador",
  gerente: "Gerente general",
  controller: "Controlling",
  comercial: "Ejecutivo de cuenta",
  produccion: "Productor",
  contabilidad: "Contabilidad",
};

// Qué puede hacer cada rol.
const PERMISOS = {
  crearPropuesta: ["admin", "gerente", "controller", "comercial"],
  editarPresupuesto: ["admin", "gerente", "controller", "comercial"],
  aprobarProyecto: ["admin", "gerente", "controller"],
  cambiarEstado: ["admin", "gerente", "controller", "comercial"],
  registrarFactura: ["admin", "gerente", "controller", "contabilidad"],
  solicitarFactura: ["admin", "gerente", "controller", "comercial", "contabilidad"],
  facturarCliente: ["admin", "gerente", "controller", "contabilidad"],
  revisarCostos: ["admin", "gerente", "controller"],
  legalizar: ["admin", "gerente", "controller", "comercial", "produccion"],
  exportarSiigo: ["admin", "gerente", "controller", "contabilidad"],
  configurarSiigo: ["admin", "gerente", "contabilidad"],
  verTablero: ["admin", "gerente", "controller"],
  verIndicadores: ["admin", "gerente"],
  gestionarUsuarios: ["admin", "gerente"],
  registrarHoras: ["admin", "gerente", "controller", "comercial", "contabilidad", "produccion"],
  verHorasEquipo: ["admin", "gerente", "controller"],
  registrarResultados: ["admin", "gerente", "controller", "comercial"],
  configurarSistema: ["admin", "gerente"],
  gestionarProveedores: ["admin", "gerente", "controller", "contabilidad"],
  gestionarClientes: ["admin", "gerente", "controller", "contabilidad", "comercial"],
  verTerceros: ["admin", "gerente", "controller", "contabilidad", "comercial"],
  verDocumentosTerceros: ["admin", "gerente", "controller", "contabilidad"],
  limpiarDatosPrueba: ["admin", "gerente"],
  verTrafico: ["admin", "gerente", "controller", "comercial", "contabilidad", "produccion"],
  gestionarTrafico: ["admin", "gerente", "controller", "comercial"],
  verPresupuesto: ["admin", "gerente", "controller", "comercial", "contabilidad"],
} satisfies Record<string, Rol[]>;

export type Permiso = keyof typeof PERMISOS;
export const puede = (u: Usuario | null, p: Permiso) => !!u && (PERMISOS[p] as Rol[]).includes(u.rol);
