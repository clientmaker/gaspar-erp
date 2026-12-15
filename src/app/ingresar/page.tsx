"use client";

import { useEffect, useRef, useState } from "react";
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
    else if (e) setError("No pudimos completar el ingreso con Google. Intenta de nuevo o pide un código por correo.");
  }, []);

  // Botón oficial de Google en esta página: Google muestra este dominio y entrega un token que Supabase valida.
  const botonGoogle = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    if (!clientId || paso !== "correo") return;
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onload = () => {
      const g = (window as unknown as { google: GoogleId }).google;
      g.accounts.id.initialize({
        client_id: clientId,
        callback: async ({ credential }: { credential: string }) => {
          setError(null);
          const { error } = await supabaseNavegador().auth.signInWithIdToken({ provider: "google", token: credential });
          if (error) return setError("Tu cuenta de Google no tiene acceso al sistema. Pídele al administrador que te agregue con ese correo.");
          window.location.href = "/panel";
        },
      });
      if (botonGoogle.current) g.accounts.id.renderButton(botonGoogle.current, { theme: "outline", size: "large", text: "continue_with", shape: "rectangular", width: botonGoogle.current.offsetWidth || 320, locale: "es" });
    };
    document.head.appendChild(script);
    return () => script.remove();
  }, [paso]);

  async function pedir(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setEnviando(true);
    const { error } = await supabaseNavegador().auth.signInWithOtp({ email: correo.trim().toLowerCase(), options: { shouldCreateUser: false } });
    setEnviando(false);
    if (error) return setError("No encontramos un usuario activo con ese correo. Si ya pediste un código, espera un minuto para pedir otro.");
    setPaso("codigo");
  }

  async function validar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setEnviando(true);
    const { error } = await supabaseNavegador().auth.verifyOtp({ email: correo.trim().toLowerCase(), token: codigo, type: "email" });
    setEnviando(false);
    if (error) return setError("El código no coincide o ya venció. Revísalo o pide uno nuevo.");
    window.location.href = "/panel";
  }

  return (
    <main className="grid min-h-dvh md:grid-cols-2">
      <section className="relative flex flex-col justify-between overflow-hidden bg-gradient-to-br from-[#9a4ae6] via-primario to-[#4b1590] p-8 text-white md:m-3 md:rounded-[28px] md:p-12">
        <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 size-96 rounded-full bg-azul/30 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-24 -left-16 size-80 rounded-full bg-verde/25 blur-3xl" />
        <div className="relative"><Marca alto={36} /></div>
        <div className="relative my-10">
          <p className="text-4xl font-extralight leading-tight md:text-5xl">arte · magia ·</p>
          <p className="text-4xl font-black leading-tight md:text-5xl">realidad</p>
        </div>
        <p className="relative text-xs uppercase tracking-[0.2em] text-white/80">Sistema de gestión de proyectos</p>
      </section>
      <div className="flex items-center justify-center px-5 py-10">
      <div className="tarjeta entrada flex w-full max-w-sm flex-col gap-6 p-7">
      <div>
        <p className="sobretitulo">Ingreso</p>
        <h1 className="titulo mt-1 text-2xl">Ingresa al sistema</h1>
      </div>
      {paso === "correo" && (
        <>
          <div ref={botonGoogle} className="flex min-h-11 w-full justify-center" />
          <p className="text-center text-xs text-suave">o con un código por correo</p>
        </>
      )}
      {paso === "correo" ? (
        <form onSubmit={pedir} className="flex flex-col gap-3">
          <input aria-label="Correo" className="campo" type="email" placeholder="tu@gaspar.com.co" value={correo} onChange={(e) => setCorreo(e.target.value)} required autoFocus />
          <button className="btn" disabled={enviando}>Enviarme un código</button>
        </form>
      ) : (
        <form onSubmit={validar} className="flex flex-col gap-3">
          <p className="text-suave">Te enviamos un código a {correo}.</p>
          <input aria-label="Código de ingreso" className="campo text-center text-2xl tracking-[0.4em]" inputMode="numeric" autoComplete="one-time-code" maxLength={8} value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ""))} required autoFocus />
          <button className="btn" disabled={enviando || codigo.length < 6}>Ingresar</button>
          <button type="button" className="text-sm text-suave underline" onClick={() => setPaso("correo")}>Cambiar correo</button>
        </form>
      )}
      {error && <p className="rounded-ui bg-error/10 p-3 text-sm text-error">{error}</p>}
      </div>
      </div>
    </main>
  );
}

type GoogleId = {
  accounts: { id: {
    initialize: (o: { client_id: string; callback: (r: { credential: string }) => void }) => void;
    renderButton: (el: HTMLElement, o: Record<string, unknown>) => void;
  } };
};
