-- Proveedores y clientes como maestros: se crean desde el RUT y concentran documentos, datos bancarios y contactos.
create table proveedor (
  id uuid primary key default gen_random_uuid(),
  razon_social text not null,
  nombre_comercial text,
  nit text unique,                        -- sin dígito de verificación
  dv text,
  tipo_persona text check (tipo_persona in ('natural', 'juridica')),
  direccion text,
  ciudad text,
  departamento text,
  telefono text,
  correo text,
  actividad_economica text,               -- código CIIU principal
  responsabilidades text[] not null default '{}',
  categoria_id int references categoria_proveedor(id),
  banco text,
  tipo_cuenta text,
  numero_cuenta text,
  contacto text,
  creado_en_siigo boolean not null default false,
  activo boolean not null default true,
  notas text,
  lectura_rut jsonb,
  creado_por uuid references usuario(id) on delete set null,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);
create index on proveedor (lower(razon_social));
create index on proveedor (lower(nombre_comercial));

alter table cliente
  add column dv text,
  add column tipo_persona text check (tipo_persona in ('natural', 'juridica')),
  add column razon_social text,
  add column direccion text,
  add column ciudad text,
  add column telefono text,
  add column correo text,
  add column actividad_economica text,
  add column creado_en_siigo boolean not null default false,
  add column notas text,
  add column lectura_rut jsonb,
  add column actualizado_en timestamptz not null default now();

create table contacto_cliente (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references cliente(id) on delete cascade,
  nombre text not null,
  cargo text,
  correo text,
  celular text,
  principal boolean not null default false,
  creado_en timestamptz not null default now()
);
create index on contacto_cliente (cliente_id);

-- Documentos de un tercero (RUT, certificación bancaria, cámara de comercio, pólizas…) con su vencimiento.
create table documento_tercero (
  id uuid primary key default gen_random_uuid(),
  proveedor_id uuid references proveedor(id) on delete cascade,
  cliente_id uuid references cliente(id) on delete cascade,
  tipo text not null,                     -- rut, certificacion_bancaria, camara_comercio, otro
  nombre text not null,
  archivo_path text not null,
  vence date,
  creado_por uuid references usuario(id) on delete set null,
  creado_en timestamptz not null default now(),
  check ((proveedor_id is null) <> (cliente_id is null))
);
create index on documento_tercero (proveedor_id);
create index on documento_tercero (cliente_id);

alter table partida add column proveedor_id uuid references proveedor(id) on delete set null;
alter table orden_compra add column proveedor_id uuid references proveedor(id) on delete set null;
alter table costo add column proveedor_id uuid references proveedor(id) on delete set null;
alter table cotizacion add column proveedor_id uuid references proveedor(id) on delete set null;

alter table proveedor enable row level security;
alter table contacto_cliente enable row level security;
alter table documento_tercero enable row level security;
create policy proveedor_lectura on proveedor for select to authenticated using (mi_rol() is not null);
create policy contacto_cliente_lectura on contacto_cliente for select to authenticated using (mi_rol() is not null and mi_rol() <> 'produccion');
create policy documento_tercero_lectura on documento_tercero for select to authenticated using (mi_rol() in ('admin', 'gerente', 'controller', 'contabilidad'));
revoke insert, update, delete on proveedor, contacto_cliente, documento_tercero from anon, authenticated;
