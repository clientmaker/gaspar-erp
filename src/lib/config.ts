import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";
import type { Tolerancia } from "@/lib/presupuesto";

export type ConfigSistema = {
  margen_minimo: number | null;   // 0..1; null mientras Gaspar no lo defina
  bloquear_bajo_margen: boolean;
  margen_validar: number | null;  // 0..1; por encima, el socio líder valida el margen
  tolerancia_pct: number;
  tolerancia_valor: number;
  dias_entrevista: number;
  dias_propuesta: number;
  dias_evento_proximo: number;
  dias_cierre: number;
  dias_legalizacion: number;
  empresa_razon_social: string | null;
  empresa_nit: string | null;
  empresa_direccion: string | null;
  oc_condiciones: string | null;
  nps_automatico: boolean;
  actualizado_en: string | null;
  actualizado_por: string | null;
};

export const CONFIG_BASE: ConfigSistema = {
  margen_minimo: null,
  bloquear_bajo_margen: false,
  margen_validar: null,
  tolerancia_pct: 0.05,
  tolerancia_valor: 0,
  dias_entrevista: 3,
  dias_propuesta: 15,
  dias_evento_proximo: 7,
  dias_cierre: 30,
  dias_legalizacion: 3,
  empresa_razon_social: null,
  empresa_nit: null,
  empresa_direccion: null,
  oc_condiciones: null,
  nps_automatico: false,
  actualizado_en: null,
  actualizado_por: null,
};

export async function configSistema(): Promise<ConfigSistema> {
  const { data } = await supabaseAdmin().from("config_sistema").select("*").eq("id", true).maybeSingle();
  if (!data) return CONFIG_BASE;
  const num = (x: unknown) => (x === null || x === undefined ? null : Number(x));
  return {
    ...CONFIG_BASE,
    ...data,
    margen_minimo: num(data.margen_minimo),
    margen_validar: num(data.margen_validar),
    tolerancia_pct: Number(data.tolerancia_pct),
    tolerancia_valor: Number(data.tolerancia_valor),
  };
}

export const tolerancia = (c: ConfigSistema): Tolerancia => ({ pct: c.tolerancia_pct, valor: c.tolerancia_valor });
