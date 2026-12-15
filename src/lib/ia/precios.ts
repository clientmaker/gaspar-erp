// Tarifas en USD por millón de tokens, de developers.openai.com/api/docs/pricing (consultado el 5 de noviembre de 2026).
type Tarifa = { entrada: number; cache: number; salida: number; entradaAudio?: number; cacheAudio?: number; salidaAudio?: number };

export const TARIFAS: Record<string, Tarifa> = {
  "gpt-realtime-2.1-mini": { entrada: 0.6, cache: 0.06, salida: 2.4, entradaAudio: 10, cacheAudio: 0.3, salidaAudio: 20 },
  "gpt-realtime-2.1": { entrada: 4, cache: 0.4, salida: 24, entradaAudio: 32, cacheAudio: 0.4, salidaAudio: 64 },
  "gpt-realtime-mini": { entrada: 0.6, cache: 0.06, salida: 2.4, entradaAudio: 10, cacheAudio: 0.3, salidaAudio: 20 },
  "gpt-5.4-mini": { entrada: 0.75, cache: 0.075, salida: 4.5 },
  "gpt-5.4-nano": { entrada: 0.2, cache: 0.02, salida: 1.25 },
  "gpt-5.5": { entrada: 5, cache: 0.5, salida: 30 },
  "gpt-5-mini": { entrada: 0.25, cache: 0.025, salida: 2 },
};

// La clave más larga primero, para que "gpt-realtime-2.1-mini" no se confunda con "gpt-realtime-2.1".
const CLAVES = Object.keys(TARIFAS).sort((a, b) => b.length - a.length);

export type Uso = {
  entrada: number;       // tokens de texto de entrada (sin caché)
  entradaAudio: number;
  cache: number;         // tokens de entrada en caché (texto + audio)
  salida: number;        // tokens de texto de salida
  salidaAudio: number;
};

export function costoUsd(modelo: string, u: Uso): number {
  const clave = CLAVES.find((k) => modelo === k || modelo.startsWith(`${k}-`)) ?? "";
  const t = TARIFAS[clave];
  if (!t) return 0;
  return (
    (u.entrada * t.entrada +
      u.entradaAudio * (t.entradaAudio ?? t.entrada) +
      u.cache * t.cache +
      u.salida * t.salida +
      u.salidaAudio * (t.salidaAudio ?? t.salida)) /
    1_000_000
  );
}

// Uso de la Responses API.
export function usoDeResponses(usage: { input_tokens?: number; output_tokens?: number; input_tokens_details?: { cached_tokens?: number } } | null | undefined): Uso {
  const cache = usage?.input_tokens_details?.cached_tokens ?? 0;
  return {
    entrada: Math.max(0, (usage?.input_tokens ?? 0) - cache),
    entradaAudio: 0,
    cache,
    salida: usage?.output_tokens ?? 0,
    salidaAudio: 0,
  };
}

// Uso del evento response.done de Realtime.
export type UsoRealtime = {
  input_token_details?: { text_tokens?: number; audio_tokens?: number; cached_tokens?: number };
  output_token_details?: { text_tokens?: number; audio_tokens?: number };
};

export function usoDeRealtime(u: UsoRealtime | null | undefined): Uso {
  const cache = u?.input_token_details?.cached_tokens ?? 0;
  const texto = u?.input_token_details?.text_tokens ?? 0;
  const audio = u?.input_token_details?.audio_tokens ?? 0;
  // El caché se descuenta proporcionalmente de texto y audio.
  const total = texto + audio || 1;
  return {
    entrada: Math.max(0, Math.round(texto - (cache * texto) / total)),
    entradaAudio: Math.max(0, Math.round(audio - (cache * audio) / total)),
    cache,
    salida: u?.output_token_details?.text_tokens ?? 0,
    salidaAudio: u?.output_token_details?.audio_tokens ?? 0,
  };
}
