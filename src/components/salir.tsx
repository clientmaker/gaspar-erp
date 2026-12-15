"use client";
import { LogOut } from "lucide-react";
import { supabaseNavegador } from "@/lib/supabase/browser";

export default function Salir() {
  return (
    <button
      className="inline-flex items-center gap-1 text-sm text-white/80 hover:text-white"
      title="Salir"
      onClick={async () => {
        await supabaseNavegador().auth.signOut();
        window.location.href = "/ingresar";
      }}
    >
      <LogOut className="ico" /> <span className="hidden sm:inline">Salir</span>
    </button>
  );
}
