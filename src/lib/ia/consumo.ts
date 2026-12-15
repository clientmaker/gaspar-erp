import "server-only";
import { env } from "@/lib/env";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { enviarCorreo } from "@/lib/correo";
import { costoUsd, type Uso } from "@/lib/ia/precios";

const UMBRALES = [50, 75, 90, 100];

function inicioMes(): { desde: string; periodo: string } {
  const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(new Date());
  return { desde: `${hoy.slice(0, 7)}-01T00:00:00-05:00`, periodo: hoy.slice(0, 7) };
}

export async function gastoMesUsd(): Promise<number> {
  const { data } = await supabaseAdmin().rpc("gasto_ia_mes", { desde: inicioMes().desde });
  return Number(data ?? 0);
}

export async function presupuestoAgotado(): Promise<boolean> {
  return (await gastoMesUsd()) >= env.presupuestoIaUsdMes;
}

export async function registrarConsumo(p: { canal: string; modelo: string; uso: Uso; proyectoId?: string | null }) {
  await supabaseAdmin().from("consumo_ia").insert({
    canal: p.canal,
    modelo: p.modelo,
    proyecto_id: p.proyectoId ?? null,
    tokens_entrada: p.uso.entrada,
    tokens_entrada_cache: p.uso.cache,
    tokens_salida: p.uso.salida,
    costo_usd: costoUsd(p.modelo, p.uso),
  });
  const gasto = await gastoMesUsd();
  const pct = (gasto / env.presupuestoIaUsdMes) * 100;
  const { periodo } = inicioMes();
  for (const umbral of UMBRALES) {
    if (pct < umbral) break;
    // La llave primaria (periodo, umbral) evita alertas duplicadas.
    const { error } = await supabaseAdmin().from("alerta_presupuesto").insert({ periodo, umbral });
    if (!error && env.correoAlertas) {
      const texto = `El consumo de IA de Gaspar llegó al ${umbral} % del tope mensual: USD ${gasto.toFixed(2)} de USD ${env.presupuestoIaUsdMes}.`;
      await enviarCorreo(env.correoAlertas, `Gaspar: consumo de IA al ${umbral} %`, `<p>${texto}</p>`, texto);
    }
  }
}
