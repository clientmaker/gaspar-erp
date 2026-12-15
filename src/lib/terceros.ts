import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const soloNit = (v: unknown) => String(v ?? "").split("-")[0].replace(/\D/g, "") || null;
const norm = (s: string) => s.trim().toLocaleLowerCase("es").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ");

// Encuentra el proveedor por NIT o por nombre (razón social o comercial). Devuelve null si no hay uno claro.
export async function resolverProveedor(p: { nit?: string | null; nombre?: string | null }): Promise<{ id: string; razon_social: string; nit: string | null } | null> {
  const sb = supabaseAdmin();
  const nit = soloNit(p.nit);
  if (nit) {
    const { data } = await sb.from("proveedor").select("id, razon_social, nit").eq("nit", nit).maybeSingle();
    if (data) return data;
  }
  if (p.nombre?.trim()) {
    const lista = await nombresProveedores();
    const n = norm(p.nombre);
    const hit = lista.find((x) => norm(x.razon_social) === n || (x.nombre_comercial && norm(x.nombre_comercial) === n));
    if (hit) return { id: hit.id, razon_social: hit.razon_social, nit: hit.nit };
  }
  return null;
}

// Para muchas filas a la vez: devuelve una función que busca el proveedor por nombre.
export async function buscadorProveedores(): Promise<(nombre: string | null | undefined) => string | null> {
  const lista = await nombresProveedores();
  const m = new Map<string, string>();
  for (const x of lista) {
    m.set(norm(x.razon_social), x.id);
    if (x.nombre_comercial) m.set(norm(x.nombre_comercial), x.id);
  }
  return (nombre) => (nombre?.trim() ? m.get(norm(nombre)) ?? null : null);
}

export async function nombresProveedores(): Promise<{ id: string; razon_social: string; nombre_comercial: string | null; nit: string | null }[]> {
  const { data } = await supabaseAdmin().from("proveedor").select("id, razon_social, nombre_comercial, nit").eq("activo", true).order("razon_social");
  return data ?? [];
}

// Sube un documento de un tercero al bucket privado.
export async function guardarDocumento(p: { proveedorId?: string; clienteId?: string; tipo: string; archivo: File; vence?: string | null; usuarioId: string }) {
  const sb = supabaseAdmin();
  const carpeta = p.proveedorId ? `proveedores/${p.proveedorId}` : `clientes/${p.clienteId}`;
  const ruta = `${carpeta}/${Date.now()}-${p.archivo.name.replace(/[^\w.-]+/g, "_")}`;
  const { error } = await sb.storage.from("terceros").upload(ruta, Buffer.from(await p.archivo.arrayBuffer()), { contentType: p.archivo.type || "application/pdf" });
  if (error) throw new Error("No pudimos guardar el documento.");
  await sb.from("documento_tercero").insert({
    proveedor_id: p.proveedorId ?? null, cliente_id: p.clienteId ?? null, tipo: p.tipo, nombre: p.archivo.name,
    archivo_path: ruta, vence: p.vence || null, creado_por: p.usuarioId,
  });
}

export const TIPOS_DOCUMENTO: Record<string, string> = {
  rut: "RUT",
  certificacion_bancaria: "Certificación bancaria",
  camara_comercio: "Cámara de comercio",
  poliza: "Póliza",
  contrato: "Contrato",
  otro: "Otro",
};
