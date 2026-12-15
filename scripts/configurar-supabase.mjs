#!/usr/bin/env node
// Crea y configura el proyecto de Supabase de Gaspar en la cuenta de ClientMaker con la Management API.
// Requiere: SUPABASE_ACCESS_TOKEN, RESEND_API_KEY. Opcional: SUPABASE_ORG_ID, SUPABASE_PROJECT_REF (si ya existe),
// CORREO_REMITENTE_DIRECCION (ej. no-responder@notificaciones.clientmaker.co), APP_URL.
// Uso: node scripts/configurar-supabase.mjs
// Al final guarda las llaves en .env.local (fuera del repo); no las imprime.

import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";

// Agrega o reemplaza variables en .env.local sin tocar las demás.
function guardarEnv(valores) {
  const lineas = existsSync(".env.local") ? readFileSync(".env.local", "utf8").split(/\r?\n/).filter(Boolean) : [];
  const fuera = lineas.filter((l) => !Object.keys(valores).some((k) => l.startsWith(`${k}=`)));
  writeFileSync(".env.local", [...fuera, ...Object.entries(valores).map(([k, v]) => `${k}=${v}`)].join("\n") + "\n", { mode: 0o600 });
}
import { randomBytes } from "node:crypto";

const API = "https://api.supabase.com/v1";
const TOKEN = process.env.SUPABASE_ACCESS_TOKEN;
if (!TOKEN) throw new Error("Falta SUPABASE_ACCESS_TOKEN");
const NOMBRE = "gaspar-erp";
const APP_URL = process.env.APP_URL || "https://gaspar.clientmaker.co";
const REMITENTE = process.env.CORREO_REMITENTE_DIRECCION || "no-responder@notificaciones.clientmaker.co";

async function api(ruta, opciones = {}) {
  const r = await fetch(`${API}${ruta}`, {
    ...opciones,
    headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json", ...(opciones.headers || {}) },
  });
  const texto = await r.text();
  if (!r.ok) throw new Error(`${opciones.method || "GET"} ${ruta} → ${r.status}: ${texto.slice(0, 400)}`);
  return texto ? JSON.parse(texto) : null;
}

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

async function proyecto() {
  if (process.env.SUPABASE_PROJECT_REF) return process.env.SUPABASE_PROJECT_REF;
  const existentes = await api("/projects");
  const ya = existentes.find((p) => p.name === NOMBRE);
  if (ya) return ya.id;
  const orgs = await api("/organizations");
  const org = process.env.SUPABASE_ORG_ID || (orgs.length === 1 ? orgs[0].id : null);
  if (!org) throw new Error(`Hay varias organizaciones; define SUPABASE_ORG_ID: ${orgs.map((o) => `${o.id} (${o.name})`).join(", ")}`);
  const p = await api("/projects", {
    method: "POST",
    body: JSON.stringify({ name: NOMBRE, organization_id: org, region: "sa-east-1", db_pass: randomBytes(24).toString("base64url") }),
  });
  console.log(`Proyecto creado: ${p.id}`);
  return p.id;
}

async function main() {
  const ref = await proyecto();
  process.stdout.write("Esperando a que el proyecto esté listo");
  for (;;) {
    const p = await api(`/projects/${ref}`);
    if (p.status === "ACTIVE_HEALTHY") break;
    process.stdout.write(".");
    await esperar(5000);
  }
  console.log(" listo.");

  // Migraciones
  const ya = await api(`/projects/${ref}/database/query`, {
    method: "POST",
    body: JSON.stringify({ query: "select to_regclass('public.proyecto') is not null as existe" }),
  });
  if (!ya[0]?.existe) {
    for (const f of readdirSync("supabase/migrations").sort()) {
      console.log(`Migración ${f}`);
      await api(`/projects/${ref}/database/query`, { method: "POST", body: JSON.stringify({ query: readFileSync(`supabase/migrations/${f}`, "utf8") }) });
    }
  } else console.log("El esquema ya existe; no se aplican migraciones.");

  // Auth: código por correo, sin registro abierto, SMTP de Resend.
  const auth = {
    site_url: APP_URL,
    uri_allow_list: `${APP_URL}/**,http://localhost:3000/**`,
    disable_signup: true,
    external_email_enabled: true,
    mailer_otp_exp: 600,
    mailer_otp_length: 6,
    mailer_subjects_magic_link: "Tu código para ingresar a Gaspar",
    mailer_templates_magic_link_content:
      '<p>Tu código para ingresar al sistema de Gaspar es:</p><p style="font-size:28px;font-weight:700;letter-spacing:6px">{{ .Token }}</p><p>Vence en 10 minutos.</p>',
    rate_limit_email_sent: 200,
  };
  if (process.env.RESEND_API_KEY) {
    Object.assign(auth, {
      smtp_host: "smtp.resend.com",
      smtp_port: "465",
      smtp_user: "resend",
      smtp_pass: process.env.RESEND_API_KEY,
      smtp_admin_email: REMITENTE,
      smtp_sender_name: "Gaspar · ClientMaker",
    });
  } else console.warn("Sin RESEND_API_KEY: Auth queda con el SMTP por defecto (límite muy bajo).");
  await api(`/projects/${ref}/config/auth`, { method: "PATCH", body: JSON.stringify(auth) });
  console.log("Auth configurado.");

  // Buckets privados para propuestas y soportes de gastos.
  await api(`/projects/${ref}/database/query`, {
    method: "POST",
    body: JSON.stringify({
      query: "insert into storage.buckets (id, name, public) values ('propuestas', 'propuestas', false), ('soportes', 'soportes', false) on conflict (id) do nothing",
    }),
  });
  console.log("Buckets listos.");

  const llaves = await api(`/projects/${ref}/api-keys?reveal=true`);
  const anon = llaves.find((k) => k.name === "anon")?.api_key;
  const service = llaves.find((k) => k.name === "service_role")?.api_key;
  // Las llaves van a .env.local (fuera del repo) y no a la consola.
  guardarEnv({
    NEXT_PUBLIC_SUPABASE_URL: `https://${ref}.supabase.co`,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: anon,
    SUPABASE_SERVICE_ROLE_KEY: service,
  });
  console.log(`Llaves de Supabase guardadas en .env.local (proyecto ${ref}).`);
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
