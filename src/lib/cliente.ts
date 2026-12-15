// Llamadas a la API desde el navegador.
export async function enviar<T = { ok: boolean }>(url: string, metodo: string, cuerpo?: unknown): Promise<T> {
  const r = await fetch(url, {
    method: metodo,
    headers: cuerpo instanceof FormData ? undefined : { "Content-Type": "application/json" },
    body: cuerpo instanceof FormData ? cuerpo : cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((d as { error?: string }).error || "No pudimos completar la acción. Revisa tu conexión e intenta de nuevo.");
  return d as T;
}
