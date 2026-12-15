import "server-only";
import { env } from "@/lib/env";
import { contenidoArchivo, pedirJson } from "@/lib/ia/llamar";

export type LecturaRut = {
  nit: string | null;                 // solo dígitos, sin DV
  dv: string | null;
  tipo_persona: "natural" | "juridica" | null;
  razon_social: string | null;        // o nombres y apellidos si es persona natural
  nombre_comercial: string | null;
  direccion: string | null;
  ciudad: string | null;
  departamento: string | null;
  telefono: string | null;
  correo: string | null;
  actividad_economica: string | null; // código CIIU principal
  responsabilidades: string[];        // "05 Impuesto sobre la renta", "48 Impuesto sobre las ventas – IVA"…
};

// Lee el RUT (formulario 001 de la DIAN) de un proveedor o cliente.
export async function leerRut(archivo: { nombre: string; tipo: string; datos: Buffer }): Promise<LecturaRut> {
  const t = { type: ["string", "null"] };
  const r = await pedirJson<LecturaRut>({
    canal: "rut",
    modelo: env.modeloChat,
    instrucciones: `Lees el RUT colombiano (formulario 001 de la DIAN) para crear un tercero en el sistema.
Extrae solo lo que se lea; si algo no se lee, null. No inventes.
- nit: casilla 5, solo dígitos y sin dígito de verificación. dv: casilla 6.
- tipo_persona: "juridica" o "natural" (casilla 24).
- razon_social: casilla 35; si es persona natural, nombres y apellidos (casillas 31 a 34) en ese orden: nombres y luego apellidos.
- nombre_comercial: casilla 36.
- direccion (casilla 41), ciudad o municipio (40), departamento (39), telefono (44), correo (42).
- actividad_economica: código CIIU de la actividad principal (casilla 46).
- responsabilidades: casilla 53, cada una como "código nombre", por ejemplo "05 Impuesto sobre la renta y complementarios régimen ordinario".`,
    contenido: [contenidoArchivo(archivo.nombre, archivo.tipo, archivo.datos)],
    nombreEsquema: "lectura_rut",
    esquema: {
      type: "object",
      additionalProperties: false,
      required: ["nit", "dv", "tipo_persona", "razon_social", "nombre_comercial", "direccion", "ciudad", "departamento", "telefono", "correo", "actividad_economica", "responsabilidades"],
      properties: {
        nit: t, dv: t, tipo_persona: { type: ["string", "null"], enum: ["natural", "juridica", null] },
        razon_social: t, nombre_comercial: t, direccion: t, ciudad: t, departamento: t, telefono: t, correo: t, actividad_economica: t,
        responsabilidades: { type: "array", items: { type: "string" } },
      },
    },
  });
  return { ...r, nit: r.nit ? r.nit.replace(/\D/g, "") || null : null };
}
