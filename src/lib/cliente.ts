// Llamadas a la API desde el navegador.
export class ErrorApi extends Error {
  constructor(mensaje: string, public status: number, public datos: Record<string, unknown>) {
    super(mensaje);
  }
}

export async function enviar<T = { ok: boolean }>(url: string, metodo: string, cuerpo?: unknown): Promise<T> {
  const r = await fetch(url, {
    method: metodo,
    headers: cuerpo instanceof FormData ? undefined : { "Content-Type": "application/json" },
    body: cuerpo instanceof FormData ? cuerpo : cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  });
  const d = (await r.json().catch(() => ({}))) as Record<string, unknown>;
  if (!r.ok) throw new ErrorApi((d.error as string) || "No pudimos completar la acción. Revisa tu conexión e intenta de nuevo.", r.status, d);
  return d as T;
}

// Envía; si el servidor pide confirmación (sobrecosto, margen bajo), pregunta y reenvía con la marca de aceptación.
export async function enviarConfirmando<T = { ok: boolean }>(
  url: string,
  metodo: string,
  cuerpo: Record<string, unknown> | FormData,
): Promise<T | null> {
  try {
    return await enviar<T>(url, metodo, cuerpo);
  } catch (e) {
    if (!(e instanceof ErrorApi) || typeof e.datos.confirmar !== "string") throw e;
    if (!window.confirm(`${e.message}\n\n${e.datos.pregunta ?? "¿Continuar de todos modos?"}`)) return null;
    const campo = e.datos.confirmar as string;
    if (cuerpo instanceof FormData) {
      cuerpo.set(campo, "1");
      return enviar<T>(url, metodo, cuerpo);
    }
    return enviar<T>(url, metodo, { ...cuerpo, [campo]: true });
  }
}
