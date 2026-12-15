import "server-only";
import { env } from "@/lib/env";

export async function enviarCorreo(para: string, asunto: string, html: string, texto: string): Promise<boolean> {
  if (!env.resendKey) {
    console.warn("RESEND_API_KEY no configurada; correo no enviado");
    return false;
  }
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.resendKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: env.correoRemitente, to: [para], subject: asunto, html, text: texto }),
  });
  if (!r.ok) console.error("Resend respondió", r.status);
  return r.ok;
}
