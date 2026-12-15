"use client";
import { supabaseNavegador } from "@/lib/supabase/browser";

export default function Salir() {
  return (
    <button
      className="text-sm text-suave underline"
      onClick={async () => {
        await supabaseNavegador().auth.signOut();
        window.location.href = "/ingresar";
      }}
    >
      Salir
    </button>
  );
}
