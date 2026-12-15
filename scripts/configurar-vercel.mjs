#!/usr/bin/env node
// Crea el proyecto en Vercel, carga las variables de entorno desde .env.local y agrega el dominio.
// Requiere VERCEL_ACCESS_TOKEN. Opcional: VERCEL_TEAM_ID (equipo de ClientMaker), DOMINIO.
// Uso: node scripts/configurar-vercel.mjs
// Después: npx vercel deploy --prod --token "$VERCEL_ACCESS_TOKEN" [--scope <equipo>]

import { readFileSync } from "node:fs";

const TOKEN = process.env.VERCEL_ACCESS_TOKEN;
if (!TOKEN) throw new Error("Falta VERCEL_ACCESS_TOKEN");
const EQUIPO = process.env.VERCEL_TEAM_ID;
const NOMBRE = "gaspar-erp";
const DOMINIO = process.env.DOMINIO || "gaspar.clientmaker.co";
const q = EQUIPO ? `?teamId=${EQUIPO}` : "";

async function api(ruta, opciones = {}) {
  const sep = ruta.includes("?") ? "&" : "?";
  const r = await fetch(`https://api.vercel.com${ruta}${q ? sep + q.slice(1) : ""}`, {
    ...opciones,
    headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok && r.status !== 409) throw new Error(`${ruta} → ${r.status}: ${JSON.stringify(d).slice(0, 300)}`);
  return d;
}

const env = Object.fromEntries(
  readFileSync(".env.local", "utf8")
    .split(/\r?\n/)
    .filter((l) => l.trim() && !l.startsWith("#") && l.includes("="))
    .map((l) => {
      const i = l.indexOf("=");
      return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^"(.*)"$/, "$1")];
    })
    .filter(([, v]) => v),
);

let p = await api(`/v9/projects/${NOMBRE}`).catch(() => null);
if (!p?.id) {
  p = await api("/v11/projects", { method: "POST", body: JSON.stringify({ name: NOMBRE, framework: "nextjs" }) });
  console.log(`Proyecto creado: ${p.id}`);
}
const variables = Object.entries(env).map(([key, value]) => ({
  key,
  value: key === "NEXT_PUBLIC_APP_URL" ? `https://${DOMINIO}` : value,
  type: key.startsWith("NEXT_PUBLIC_") ? "plain" : "encrypted",
  target: ["production", "preview"],
}));
await api(`/v10/projects/${p.id}/env?upsert=true`, { method: "POST", body: JSON.stringify(variables) });
console.log(`${variables.length} variables cargadas.`);
const dom = await api(`/v10/projects/${p.id}/domains`, { method: "POST", body: JSON.stringify({ name: DOMINIO }) });
console.log(`Dominio ${DOMINIO}: ${dom.verified ? "verificado" : "pendiente de DNS"}`);
console.log(`DNS: CNAME ${DOMINIO.split(".")[0]} → cname.vercel-dns.com`);
