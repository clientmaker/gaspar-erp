import "server-only";
import { env } from "@/lib/env";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { proyectosConResumen } from "@/lib/datos";
import { revisar, type Senal } from "@/lib/senales";
import { configSistema, tolerancia } from "@/lib/config";
import { codigoOrden, ordenes } from "@/lib/ordenes";
import { pedirTexto } from "@/lib/ia/llamar";
import { enviarCorreo } from "@/lib/correo";
import { hoyBogota } from "@/lib/formato";

// Agente nocturno: revisa todos los proyectos activos, redacta el resumen y deja el tablero del día.
export async function generarTablero(): Promise<{ fecha: string; senales: Senal[]; resumen: string | null }> {
  const fecha = hoyBogota();
  const proyectos = await proyectosConResumen(["borrador", "propuesta", "aprobado", "ejecutado"]);
  const cfg = await configSistema();
  const emitidas = await ordenes({ estado: "emitida" });
  const senales = revisar(
    proyectos.map((p) => ({
      ...p,
      subtotalSinIva: p.resumen.subtotalSinIva,
      costoPresupuestado: p.resumen.costoPresupuestado,
      costoReal: p.resumen.costoReal,
      margenPresupuestado: p.resumen.margenPresupuestado,
      margenReal: p.resumen.margenReal,
      ordenesPorFacturar: emitidas.filter((o) => o.proyecto_id === p.id && o.cierre_decision !== "liberar").map((o) => ({ codigo: codigoOrden(o.numero), proveedor: o.proveedor, saldo: o.cruce.saldo })),
    })),
    fecha,
    {
      tolerancia: tolerancia(cfg),
      margenMinimo: cfg.margen_minimo,
      diasEntrevista: cfg.dias_entrevista,
      diasPropuesta: cfg.dias_propuesta,
      diasEventoProximo: cfg.dias_evento_proximo,
      diasCierre: cfg.dias_cierre,
      diasLegalizacion: cfg.dias_legalizacion,
    },
  );

  let resumen: string | null = null;
  const enCurso = proyectos.filter((p) => p.estado === "aprobado").length;
  const propuestas = proyectos.filter((p) => p.estado === "propuesta").length;
  const porCerrar = proyectos.filter((p) => p.estado === "ejecutado").length;
  try {
    resumen = await pedirTexto({
      canal: "tablero",
      modelo: env.modeloChat,
      instrucciones: `Eres el asistente de operaciones de Gaspar Experiential. Escribe el resumen de la mañana para el CFO.
Español de Colombia, directo, sin saludos ni relleno. Máximo 120 palabras, en prosa (sin viñetas ni markdown).
Empieza por lo más urgente y di qué hay que hacer hoy. Usa solo los datos que te doy; no inventes cifras.`,
      texto: JSON.stringify({ fecha, proyectos_en_produccion: enCurso, propuestas_abiertas: propuestas, por_cerrar: porCerrar, senales }),
    });
  } catch (e) {
    console.error("No se pudo redactar el resumen:", e instanceof Error ? e.message : e);
  }

  await supabaseAdmin().from("tablero_diario").upsert({ fecha, resumen, senales, generado_en: new Date().toISOString() });

  if (env.correoTablero) {
    const urgentes = senales.filter((s) => s.gravedad === "alta");
    const lista = urgentes.map((s) => `<li><b>${s.proyecto}</b>: ${s.texto}</li>`).join("");
    const html = `<p>${resumen ?? "Resumen no disponible hoy."}</p>${lista ? `<p>Urgente:</p><ul>${lista}</ul>` : ""}<p><a href="${env.appUrl}/panel">Abrir el tablero</a></p>`;
    for (const para of env.correoTablero.split(",").map((s) => s.trim()).filter(Boolean)) {
      await enviarCorreo(para, `Gaspar · tablero del ${fecha}`, html, `${resumen ?? ""}\n\n${env.appUrl}/panel`);
    }
  }
  return { fecha, senales, resumen };
}
