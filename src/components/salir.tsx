"use client";
import { LogOut } from "lucide-react";
import { supabaseNavegador } from "@/lib/supabase/browser";

export default function Salir({ soloIcono }: { soloIcono?: boolean }) {
  return (
    <button
      className="inline-flex items-center gap-1.5 rounded-lg p-1.5 text-sm text-white/60 transition-colors hover:bg-white/10 hover:text-white"
      title="Salir"
      aria-label="Salir"
      onClick={async () => {
        await supabaseNavegador().auth.signOut();
        window.location.href = "/ingresar";
      }}
    >
      <LogOut className="size-4" /> {!soloIcono && <span>Salir</span>}
    </button>
  );
}
