"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { enviar } from "@/lib/cliente";

export default function Revisado({ id, inicial }: { id: string; inicial: boolean }) {
  const [v, setV] = useState(inicial);
  const router = useRouter();
  return (
    <label className="flex shrink-0 items-center gap-2 text-sm">
      <input
        type="checkbox"
        checked={v}
        onChange={async (e) => {
          const nuevo = e.target.checked;
          setV(nuevo);
          await enviar("/api/gasparin/feedback", "PATCH", { id, revisado: nuevo }).catch(() => setV(!nuevo));
          router.refresh();
        }}
      />
      Revisado
    </label>
  );
}
