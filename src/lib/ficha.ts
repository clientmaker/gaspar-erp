// Ficha del proyecto: lo indispensable para que un proyecto nazca y se pueda seguir.
// La IA la llena a partir de la propuesta y la completa entrevistando al comercial.
// La lista de campos es una primera versión para validar con Alex.

export type PartidaFicha = {
  seccion: string;
  concepto: string;
  descripcion: string | null;
  cantidad: number;
  dias: number;
  valor_unitario: number;
  costo_unitario: number | null;   // lo que cobra el proveedor, aunque sea aproximado
  proveedor: string | null;
};

// Partidas que se venden y aún no tienen costo: la entrevista las pregunta, sin volverlas indispensables.
export const partidasSinCostoFicha = (f: Ficha) =>
  (f.partidas ?? []).filter((p) => (p.valor_unitario ?? 0) > 0 && !((p.costo_unitario ?? 0) > 0));

export type Ficha = {
  cliente: string | null;
  nit_cliente: string | null;
  tipo_cliente: string | null;
  nombre_proyecto: string | null;
  ciudad: string | null;
  lugar: string | null;
  fecha_inicio: string | null;        // YYYY-MM-DD
  fecha_fin: string | null;
  contacto_cliente: string | null;    // nombre y correo o celular
  valor_sin_iva: number | null;
  condiciones_pago: string | null;    // anticipo, plazo y forma de pago
  anticipo_pct: number | null;
  entregables: string | null;         // qué se entrega y cuándo
  observaciones: string | null;
  partidas: PartidaFicha[];
};

export const FICHA_VACIA: Ficha = {
  cliente: null, nit_cliente: null, tipo_cliente: null, nombre_proyecto: null, ciudad: null, lugar: null,
  fecha_inicio: null, fecha_fin: null, contacto_cliente: null, valor_sin_iva: null, condiciones_pago: null,
  anticipo_pct: null, entregables: null, observaciones: null, partidas: [],
};

type Campo = { clave: keyof Ficha; etiqueta: string; indispensable: boolean };

export const CAMPOS: Campo[] = [
  { clave: "cliente", etiqueta: "Cliente", indispensable: true },
  { clave: "nit_cliente", etiqueta: "NIT del cliente", indispensable: false },
  { clave: "tipo_cliente", etiqueta: "Tipo de cliente", indispensable: true },
  { clave: "nombre_proyecto", etiqueta: "Nombre del proyecto", indispensable: true },
  { clave: "ciudad", etiqueta: "Ciudad", indispensable: true },
  { clave: "lugar", etiqueta: "Lugar del evento", indispensable: false },
  { clave: "fecha_inicio", etiqueta: "Fecha de inicio", indispensable: true },
  { clave: "fecha_fin", etiqueta: "Fecha de fin", indispensable: true },
  { clave: "contacto_cliente", etiqueta: "Contacto del cliente", indispensable: true },
  { clave: "valor_sin_iva", etiqueta: "Valor sin IVA", indispensable: true },
  { clave: "condiciones_pago", etiqueta: "Condiciones de pago", indispensable: true },
  { clave: "anticipo_pct", etiqueta: "Anticipo (%)", indispensable: false },
  { clave: "entregables", etiqueta: "Entregables y fechas de entrega", indispensable: true },
  { clave: "observaciones", etiqueta: "Observaciones", indispensable: false },
];

const vacio = (v: unknown) => v == null || (typeof v === "string" && !v.trim());

export function faltantes(f: Ficha): Campo[] {
  return CAMPOS.filter((c) => c.indispensable && vacio(f[c.clave]));
}

export const fichaCompleta = (f: Ficha) => faltantes(f).length === 0;

// Une lo que trae la IA sobre lo que ya había: un dato nuevo vacío nunca borra uno existente.
export function unirFicha(base: Ficha, nueva: Partial<Ficha>): Ficha {
  const r: Ficha = { ...FICHA_VACIA, ...base };
  for (const c of CAMPOS) {
    const v = nueva[c.clave];
    if (!vacio(v)) (r as Record<string, unknown>)[c.clave] = v;
  }
  if (nueva.partidas && nueva.partidas.length > 0) r.partidas = nueva.partidas;
  return r;
}

// La IA no decide si la ficha está completa: si falta algo indispensable y el mensaje no lo pide, se agrega.
export function asegurarFaltantes(mensaje: string, pendientes: string[]): string {
  if (!pendientes.length || mensaje.includes("?")) return mensaje;
  const lista = pendientes.length === 1 ? pendientes[0] : `${pendientes.slice(0, -1).join(", ")} y ${pendientes.at(-1)}`;
  return `Aún falta ${lista.toLowerCase()} para crear el proyecto. ¿Lo tienes?`;
}
