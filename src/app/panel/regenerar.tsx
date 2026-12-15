"use client";
import { useState } from "react";
import { enviar } from "@/lib/cliente";
import { RefreshCw } from "lucide-react";

export default function Regenerar() {
  const [cargando, setCargando] = useState(false);
  return (
    <button
      className="btn btn-secundario"
      disabled={cargando}
      onClick={async () => {
        setCargando(true);
        try {
          await enviar("/api/cron/tablero", "POST");
          window.location.reload();
        } catch (e) {
          alert(e instanceof Error ? e.message : "No pudimos actualizar.");
          setCargando(false);
        }
      }}
    >
      <RefreshCw className={`ico ${cargando ? "animate-spin" : ""}`} /> {cargando ? "Revisando proyectos…" : "Revisar ahora"}
    </button>
  );
}
