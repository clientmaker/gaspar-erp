// Catálogos del tráfico. Sin dependencias de servidor: lo usan la API y las pantallas.
export const AREAS: Record<string, string> = {
  cuentas: "Cuentas",
  creatividad: "Creatividad",
  produccion: "Producción",
  logistica: "Logística",
  administrativo: "Administrativo",
};

export const ESTADOS_TAREA: Record<string, string> = {
  pendiente: "Pendiente",
  en_curso: "En curso",
  en_revision: "En revisión",
  bloqueada: "Bloqueada",
  lista: "Lista",
};

export const PRIORIDADES: Record<string, string> = { alta: "Alta", media: "Media", baja: "Baja" };

export type Tarea = {
  id: string;
  proyecto_id: string | null;
  titulo: string;
  notas: string | null;
  area: string;
  responsable_id: string | null;
  fecha_entrega: string | null;
  prioridad: string;
  estado: string;
  terminada_en: string | null;
};

// Orden de la lista: vencidas y más próximas primero; sin fecha al final; dentro, la prioridad alta arriba.
const PESO: Record<string, number> = { alta: 0, media: 1, baja: 2 };
export function ordenar<T extends Pick<Tarea, "fecha_entrega" | "prioridad">>(ts: T[]): T[] {
  return [...ts].sort((a, b) =>
    (a.fecha_entrega ?? "9999").localeCompare(b.fecha_entrega ?? "9999") || (PESO[a.prioridad] ?? 1) - (PESO[b.prioridad] ?? 1));
}
