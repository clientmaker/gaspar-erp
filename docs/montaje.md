# Montaje

Mismo esquema de ClientMaker que el asesor de Chang'an: Supabase (base de datos, ingreso con código por correo y archivos), Vercel (hosting y tarea nocturna), OpenAI y Resend.

1. `node scripts/configurar-supabase.mjs`: crea el proyecto gaspar-erp, aplica las migraciones, crea los buckets privados "propuestas" y "soportes" y configura el correo de ingreso. Usa SUPABASE_ACCESS_TOKEN.
2. `node scripts/configurar-vercel.mjs`: crea el proyecto, carga las variables de `.env.example` y apunta gaspar.clientmaker.co. Usa VERCEL_ACCESS_TOKEN.
3. Crear el primer administrador en la tabla `usuario`; los demás se crean desde Usuarios.
4. Contabilidad llena las cuentas en Configuración antes de la primera exportación a Siigo.

La tarea nocturna está en `vercel.json`: 10:00 UTC, 5:00 a. m. en Bogotá. El gasto de IA tiene tope mensual (PRESUPUESTO_IA_USD_MES, 60 por defecto) con alertas al 50, 75, 90 y 100 %.

Pruebas: `npm test` (cálculos y Siigo) y `scripts/probar-db.sh` (permisos, requiere Postgres 16 local).
