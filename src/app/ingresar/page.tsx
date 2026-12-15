"use client";

import { useEffect, useState } from "react";
import { supabaseNavegador } from "@/lib/supabase/browser";
import Marca from "@/components/marca";

export default function Ingresar() {
  const [correo, setCorreo] = useState("");
  const [codigo, setCodigo] = useState("");
  const [paso, setPaso] = useState<"correo" | "codigo">("correo");
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    const e = new URLSearchParams(window.location.search).get("error");
    if (e === "sin-acceso") setError("Tu cuenta de Google no tiene acceso al sistema. Pídele al administrador que te agregue con ese correo.");
    else if (e) setError("No pudimos completar el ingreso con Google. Intenta de nuevo.");
  }, []);

  async function google() {
    setError(null);
    await supabaseNavegador().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback`, queryParams: { prompt: "select_account" } },
    });
  }

  async function pedir(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setEnviando(true);
    const { error } = await supabaseNavegador().auth.signInWithOtp({ email: correo.trim().toLowerCase(), options: { shouldCreateUser: false } });
    setEnviando(false);
    if (error) return setError("No encontramos un usuario activo con ese correo, o hay que esperar un momento para pedir otro código.");
    setPaso("codigo");
  }

  async function validar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setEnviando(true);
    const { error } = await supabaseNavegador().auth.verifyOtp({ email: correo.trim().toLowerCase(), token: codigo, type: "email" });
    setEnviando(false);
    if (error) return setError("Código incorrecto o vencido.");
    window.location.href = "/panel";
  }

  return (
    <main className="grid min-h-dvh md:grid-cols-2">
      <section className="flex flex-col justify-between bg-primario p-8 text-white md:p-12">
        <Marca alto={36} />
        <div className="my-10">
          <p className="text-4xl font-extralight leading-tight md:text-5xl">arte · magia ·</p>
          <p className="text-4xl font-black leading-tight md:text-5xl">realidad</p>
        </div>
        <p className="text-xs uppercase tracking-[0.2em] text-white/70">Sistema de gestión de proyectos</p>
      </section>
      <div className="mx-auto flex w-full max-w-sm flex-col justify-center gap-6 px-5 py-10">
      <div>
        <p className="sobretitulo">Ingreso</p>
        <h1 className="titulo mt-1 text-2xl">Ingresa con tu correo</h1>
      </div>
      {paso === "correo" && (
        <>
          <button type="button" className="btn btn-secundario w-full" onClick={google}>
            <svg viewBox="0 0 24 24" className="ico" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.8z"/><path fill="#34A853" d="M12 24c3.2 0 6-1.1 7.9-2.9l-3.9-3c-1.1.7-2.4 1.2-4 1.2-3.1 0-5.7-2.1-6.7-4.9h-4v3.1A12 12 0 0 0 12 24z"/><path fill="#FBBC05" d="M5.3 14.4a7.2 7.2 0 0 1 0-4.7V6.6h-4a12 12 0 0 0 0 10.8z"/><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1C6.3 6.9 8.9 4.8 12 4.8z"/></svg>
            Ingresar con Google
          </button>
          <p className="text-center text-xs text-suave">o con un código por correo</p>
        </>
      )}
      {paso === "correo" ? (
        <form onSubmit={pedir} className="flex flex-col gap-3">
          <input className="campo" type="email" placeholder="tu@gaspar.com.co" value={correo} onChange={(e) => setCorreo(e.target.value)} required autoFocus />
          <button className="btn btn-primario" disabled={enviando}>Enviarme un código</button>
        </form>
      ) : (
        <form onSubmit={validar} className="flex flex-col gap-3">
          <p className="text-suave">Te enviamos un código a {correo}.</p>
          <input className="campo text-center text-2xl tracking-[0.4em]" inputMode="numeric" autoComplete="one-time-code" maxLength={8} value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ""))} required autoFocus />
          <button className="btn btn-primario" disabled={enviando || codigo.length < 6}>Ingresar</button>
          <button type="button" className="text-sm text-suave underline" onClick={() => setPaso("correo")}>Cambiar correo</button>
        </form>
      )}
      {error && <p className="rounded-ui bg-error/10 p-3 text-sm text-error">{error}</p>}
      </div>
    </main>
  );
}
