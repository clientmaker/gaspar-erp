-- Gaspar ERP · esquema inicial (MVP)
-- Lectura: cualquier usuario activo, con RLS. Escritura: solo el servidor (service role), después de validar el rol.

create extension if not exists pgcrypto;

-- Tipos ---------------------------------------------------------------------

create type rol_usuario as enum ('admin', 'controller', 'comercial', 'produccion', 'contabilidad');
create type estado_proyecto as enum ('borrador', 'propuesta', 'aprobado', 'ejecutado', 'cerrado', 'perdido');
create type origen_costo as enum ('factura', 'tarjeta', 'viatico', 'caja_menor');
create type estado_costo as enum ('pendiente', 'aprobado', 'rechazado');

-- Usuarios ------------------------------------------------------------------

create table usuario (
  id uuid primary key references auth.users(id) on delete cascade,
  correo text not null unique,
  nombre text not null,
  documento text,                         -- cédula: tercero en Siigo para legalizaciones
  rol rol_usuario not null,
  activo boolean not null default true,
  creado_en timestamptz not null default now()
);

-- Catálogos -----------------------------------------------------------------

create table cliente (
  id uuid primary key default gen_random_uuid(),
  nombre text not null unique,
  nit text,
  tipo text,                              -- agencia, marca directa, gobierno…
  creado_en timestamptz not null default now()
);

create table categoria_proveedor (
  id int generated always as identity primary key,
  nombre text not null unique,
  cuenta_contable text                    -- cuenta de costo en Siigo; la define contabilidad
);

insert into categoria_proveedor (nombre) values
  ('Adecuaciones locativas'), ('Alojamiento y manutención'), ('Catering'), ('Compras y suministros'),
  ('Dominio y Pagina Web'), ('Elementos de aseo y cafetería'), ('Escenografía'), ('Freelance producción y cuentas'),
  ('Locaciones'), ('Merchandising'), ('Otros'), ('Personal temporal'), ('Pólizas de Cumplimiento'),
  ('Tiquetes aéreos'), ('Transportes'), ('Útiles papelería y fotocopias');

-- Configuración contable para la exportación a Siigo (una fila por origen de costo).
create table config_siigo (
  origen origen_costo primary key,
  tipo_comprobante text not null,         -- código del tipo de comprobante en Siigo
  cuenta_contrapartida text               -- cuenta crédito (por pagar al empleado, tarjeta, proveedor)
);

insert into config_siigo (origen, tipo_comprobante) values
  ('viatico', '5'), ('caja_menor', '6'), ('tarjeta', '11'), ('factura', '11');

-- Proyectos -----------------------------------------------------------------

create table proyecto (
  id uuid primary key default gen_random_uuid(),
  codigo text unique,                     -- nombre del proyecto en archivos y Siigo, ej. 105-08-2026
  centro_costo text,                      -- código del centro de costo en Siigo, ej. 2026-54
  nombre text not null,
  cliente_id uuid references cliente(id) on delete set null,
  estado estado_proyecto not null default 'borrador',
  comercial_id uuid references usuario(id) on delete set null,
  productor_id uuid references usuario(id) on delete set null,
  ciudad text,
  lugar text,
  fecha_inicio date,
  fecha_fin date,
  contacto_cliente text,
  condiciones_pago text,
  anticipo_pct numeric(5, 2),
  gestion_pct numeric(6, 4) not null default 0.12,   -- comisión de gestión sobre el subtotal
  iva_pct numeric(6, 4) not null default 0.19,
  valor_propuesta numeric(16, 2),          -- subtotal sin IVA declarado en la propuesta
  notas text,
  propuesta_path text,                    -- archivo en el bucket propuestas
  ficha jsonb not null default '{}',      -- lo que la IA extrajo y completó en la entrevista
  entrevista jsonb not null default '[]', -- [{rol: 'ia'|'comercial', texto}]
  creado_por uuid references usuario(id) on delete set null,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  presentado_en timestamptz,
  aprobado_en timestamptz,
  cerrado_en timestamptz
);
create index on proyecto (estado);

-- Presupuesto: cotización al cliente (partes 1 y 2 del Excel actual).
create table partida (
  id uuid primary key default gen_random_uuid(),
  proyecto_id uuid not null references proyecto(id) on delete cascade,
  seccion text not null,                  -- CREATIVIDAD, PRODUCCIÓN, PERSONAL…
  concepto text not null,
  descripcion text,
  cantidad numeric(14, 2) not null default 1,
  dias numeric(10, 2) not null default 1,
  valor_unitario numeric(16, 2) not null default 0,  -- precio al cliente
  costo_unitario numeric(16, 2) not null default 0,  -- costo para Gaspar
  proveedor text,
  categoria_id int references categoria_proveedor(id),
  orden int not null default 0
);
create index on partida (proyecto_id, orden);

-- Costos reales (parte 3 del Excel): facturas de proveedores y gastos legalizados desde campo.
create table costo (
  id uuid primary key default gen_random_uuid(),
  proyecto_id uuid not null references proyecto(id) on delete cascade,
  partida_id uuid references partida(id) on delete set null,
  origen origen_costo not null,
  estado estado_costo not null default 'pendiente',
  fecha date not null default current_date,
  proveedor text,
  nit text,
  documento text,                         -- número de factura o soporte, ej. FC-1-1569
  concepto text not null,
  valor numeric(16, 2) not null check (valor > 0),
  cargo text not null default 'cliente' check (cargo in ('cliente', 'agencia')),
  categoria_id int references categoria_proveedor(id),
  soporte_path text,                      -- foto en el bucket soportes
  lectura_ia jsonb,                       -- lo que la IA leyó del soporte
  registrado_por uuid references usuario(id) on delete set null,
  revisado_por uuid references usuario(id) on delete set null,
  revisado_en timestamptz,
  motivo_rechazo text,
  exportacion_id uuid,
  creado_en timestamptz not null default now()
);
create index on costo (proyecto_id);
create index on costo (estado);

create table exportacion_siigo (
  id uuid primary key default gen_random_uuid(),
  consecutivo int,
  fecha date not null default current_date,
  filas int not null,
  creado_por uuid references usuario(id) on delete set null,
  creado_en timestamptz not null default now()
);
alter table costo add constraint costo_exportacion_fk foreign key (exportacion_id) references exportacion_siigo(id) on delete set null;

-- Bitácora del proyecto: cambios de estado y notas.
create table evento_proyecto (
  id bigint generated always as identity primary key,
  proyecto_id uuid not null references proyecto(id) on delete cascade,
  tipo text not null,                     -- estado, nota, costo, exportacion
  texto text not null,
  usuario_id uuid references usuario(id) on delete set null,
  creado_en timestamptz not null default now()
);
create index on evento_proyecto (proyecto_id, id);

-- Tablero de la mañana: lo genera el agente nocturno.
create table tablero_diario (
  fecha date primary key,
  resumen text,
  senales jsonb not null default '[]',
  generado_en timestamptz not null default now()
);

-- Consumo de IA ------------------------------------------------------------

create table consumo_ia (
  id bigint generated always as identity primary key,
  canal text not null,                    -- propuesta, entrevista, soporte, tablero
  modelo text not null,
  proyecto_id uuid references proyecto(id) on delete set null,
  tokens_entrada int not null default 0,
  tokens_entrada_cache int not null default 0,
  tokens_salida int not null default 0,
  costo_usd numeric(12, 6) not null default 0,
  creado_en timestamptz not null default now()
);
create index on consumo_ia (creado_en);

create table alerta_presupuesto (
  periodo text not null,                  -- YYYY-MM
  umbral int not null,
  enviada_en timestamptz not null default now(),
  primary key (periodo, umbral)
);

create or replace function gasto_ia_mes(desde timestamptz) returns numeric
language sql stable security definer set search_path = public as $$
  select coalesce(sum(costo_usd), 0) from consumo_ia where creado_en >= desde
$$;

-- Permisos ------------------------------------------------------------------

create or replace function mi_rol() returns rol_usuario
language sql stable security definer set search_path = public as $$
  select rol from usuario where id = auth.uid() and activo
$$;

alter table usuario enable row level security;
alter table cliente enable row level security;
alter table categoria_proveedor enable row level security;
alter table config_siigo enable row level security;
alter table proyecto enable row level security;
alter table partida enable row level security;
alter table costo enable row level security;
alter table exportacion_siigo enable row level security;
alter table evento_proyecto enable row level security;
alter table tablero_diario enable row level security;
alter table consumo_ia enable row level security;
alter table alerta_presupuesto enable row level security;

-- Todo usuario activo lee la operación; producción solo ve los costos que registró.
create policy usuario_lectura on usuario for select to authenticated using (mi_rol() is not null);
create policy cliente_lectura on cliente for select to authenticated using (mi_rol() is not null);
create policy categoria_lectura on categoria_proveedor for select to authenticated using (mi_rol() is not null);
create policy config_siigo_lectura on config_siigo for select to authenticated using (mi_rol() in ('admin', 'controller', 'contabilidad'));
create policy proyecto_lectura on proyecto for select to authenticated using (mi_rol() is not null);
create policy partida_lectura on partida for select to authenticated using (mi_rol() is not null and mi_rol() <> 'produccion');
create policy costo_lectura on costo for select to authenticated using (
  mi_rol() in ('admin', 'controller', 'comercial', 'contabilidad') or (mi_rol() = 'produccion' and registrado_por = auth.uid())
);
create policy exportacion_lectura on exportacion_siigo for select to authenticated using (mi_rol() in ('admin', 'controller', 'contabilidad'));
create policy evento_lectura on evento_proyecto for select to authenticated using (mi_rol() is not null);
create policy tablero_lectura on tablero_diario for select to authenticated using (mi_rol() in ('admin', 'controller'));
create policy consumo_lectura on consumo_ia for select to authenticated using (mi_rol() = 'admin');

revoke insert, update, delete on all tables in schema public from anon, authenticated;
grant execute on function mi_rol to authenticated;
revoke execute on function gasto_ia_mes from public, anon, authenticated;
grant execute on function gasto_ia_mes to service_role;
