// Variables de entorno del servidor. Fallan al usarse, no al importar, para que el build no dependa de ellas.
function req(nombre: string): string {
  const v = process.env[nombre];
  if (!v) throw new Error(`Falta la variable de entorno ${nombre}`);
  return v;
}

export const env = {
  get supabaseUrl() { return req("NEXT_PUBLIC_SUPABASE_URL"); },
  get supabaseAnonKey() { return req("NEXT_PUBLIC_SUPABASE_ANON_KEY"); },
  get supabaseServiceKey() { return req("SUPABASE_SERVICE_ROLE_KEY"); },
  get openaiKey() { return req("OPENAI_API_KEY"); },
  get modeloChat() { return process.env.OPENAI_MODELO_CHAT || "gpt-5.4-mini"; },
  get modeloAnalisis() { return process.env.OPENAI_MODELO_ANALISIS || "gpt-5.5"; },
  get resendKey() { return process.env.RESEND_API_KEY || ""; },
  get correoRemitente() { return process.env.CORREO_REMITENTE || "Gaspar · ClientMaker <no-responder@notificaciones.clientmaker.co>"; },
  get correoAlertas() { return process.env.CORREO_ALERTAS_PRESUPUESTO || ""; },
  get correoTablero() { return process.env.CORREO_TABLERO || ""; },
  get presupuestoIaUsdMes() { return Number(process.env.PRESUPUESTO_IA_USD_MES || 60); },
  get cronSecret() { return process.env.CRON_SECRET || ""; },
  get appUrl() { return process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"; },
};

export const ZONA_HORARIA = "America/Bogota";
