"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2, Send } from "lucide-react";
import { enviar } from "@/lib/cliente";

export default function Enviar({ periodo, reenvio }: { periodo: string; reenvio: boolean }) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false);
  return (
    <button className="btn" disabled={ocupado} onClick={async () => {
      if (!confirm(reenvio ? "¿Volver a enviar el cierre del mes? Se reemplazan los valores enviados antes." : "¿Enviar el cierre del mes a contabilidad? Queda registrado en la bitácora de cada proyecto.")) return;
      setOcupado(true);
      try { await enviar("/api/cierre-mensual", "POST", { periodo }); router.refresh(); }
      catch (e) { alert((e as Error).message); }
      finally { setOcupado(false); }
    }}>
      {ocupado ? <Loader2 className="ico animate-spin" /> : <Send className="ico" />} {reenvio ? "Volver a enviar" : "Enviar a contabilidad"}
    </button>
  );
}
