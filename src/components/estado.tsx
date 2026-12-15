import { ESTADOS } from "@/lib/formato";

// Color de cada estado con la paleta de Gaspar.
const COLOR: Record<string, string> = {
  borrador: "etiqueta-gris",
  propuesta: "etiqueta-azul",
  aprobado: "etiqueta-morado",
  ejecutado: "etiqueta-verde",
  cerrado: "etiqueta-oscuro",
  perdido: "etiqueta-gris",
};

export default function Estado({ estado }: { estado: string }) {
  return <span className={`etiqueta ${COLOR[estado] ?? ""}`}>{ESTADOS[estado] ?? estado}</span>;
}
