import "server-only";
import { soloNit } from "@/lib/terceros";

const TEXTO_PROVEEDOR = ["razon_social", "nombre_comercial", "dv", "direccion", "ciudad", "departamento", "telefono", "correo", "actividad_economica", "banco", "tipo_cuenta", "numero_cuenta", "contacto", "notas"] as const;
const TEXTO_CLIENTE = ["nombre", "razon_social", "dv", "tipo", "direccion", "ciudad", "telefono", "correo", "actividad_economica", "notas"] as const;

type Entrada = Record<string, unknown>;
const texto = (v: unknown) => (v === null || v === undefined ? null : String(v).trim().slice(0, 500) || null);

// Toma de un cuerpo (JSON o FormData convertido) solo los campos permitidos, ya normalizados.
export function camposProveedor(b: Entrada): Record<string, unknown> {
  const c: Record<string, unknown> = {};
  for (const k of TEXTO_PROVEEDOR) if (k in b) c[k] = texto(b[k]);
  if ("nit" in b) c.nit = soloNit(b.nit);
  if ("tipo_persona" in b) c.tipo_persona = b.tipo_persona === "natural" || b.tipo_persona === "juridica" ? b.tipo_persona : null;
  if ("categoria_id" in b) c.categoria_id = Number(b.categoria_id) || null;
  if ("responsabilidades" in b) c.responsabilidades = lista(b.responsabilidades);
  for (const k of ["creado_en_siigo", "activo"] as const) if (k in b) c[k] = b[k] === true || b[k] === "true" || b[k] === "1";
  return c;
}

export function camposCliente(b: Entrada): Record<string, unknown> {
  const c: Record<string, unknown> = {};
  for (const k of TEXTO_CLIENTE) if (k in b) c[k] = texto(b[k]);
  if ("nit" in b) c.nit = soloNit(b.nit);
  if ("tipo_persona" in b) c.tipo_persona = b.tipo_persona === "natural" || b.tipo_persona === "juridica" ? b.tipo_persona : null;
  if ("socio_id" in b) c.socio_id = typeof b.socio_id === "string" && /^[0-9a-f-]{36}$/.test(b.socio_id) ? b.socio_id : null;
  if ("creado_en_siigo" in b) c.creado_en_siigo = b.creado_en_siigo === true || b.creado_en_siigo === "true" || b.creado_en_siigo === "1";
  return c;
}

function lista(v: unknown): string[] {
  if (Array.isArray(v)) return v.map(String).filter(Boolean);
  if (typeof v === "string") {
    try { const x = JSON.parse(v); if (Array.isArray(x)) return x.map(String); } catch { /* texto plano */ }
    return v.split("\n").map((s) => s.trim()).filter(Boolean);
  }
  return [];
}

export const formAObjeto = (f: FormData): Entrada => Object.fromEntries([...f.entries()].filter(([, v]) => typeof v === "string"));
