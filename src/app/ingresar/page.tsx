"use client";

import { useState } from "react";
import { supabaseNavegador } from "@/lib/supabase/browser";
import Marca from "@/components/marca";

export default function Ingresar() {
  const [correo, setCorreo] = useState("");
  const [codigo, setCodigo] = useState("");
  const [paso, setPaso] = useState<"correo" | "codigo">("correo");
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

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
