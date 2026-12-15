-- Ingresos del proyecto: anticipos y facturas al cliente, sus pagos y la cartera.
-- El comercial o el controller solicitan la factura; contabilidad la emite en Siigo y registra su número.
create type tipo_factura_cliente as enum ('anticipo', 'factura', 'nota_credito');
create type estado_factura_cliente as enum ('solicitada', 'emitida', 'anulada');

create table factura_cliente (
  id uuid primary key default gen_random_uuid(),
  proyecto_id uuid not null references proyecto(id) on delete cascade,
  tipo tipo_factura_cliente not null default 'factura',
  estado estado_factura_cliente not null default 'solicitada',
  concepto text not null,
  valor numeric(16, 2) not null check (valor > 0),   -- sin IVA
  iva_pct numeric(6, 4) not null default 0.19,
  numero text,                                       -- número de la factura en Siigo
  fecha date,                                        -- fecha de emisión
  vence date,                                        -- fecha de pago acordada
  notas text,
  solicitada_por uuid references usuario(id) on delete set null,
  solicitada_en timestamptz not null default now(),
  emitida_por uuid references usuario(id) on delete set null,
  emitida_en timestamptz,
  anulada_en timestamptz
);
create index on factura_cliente (proyecto_id);
create index on factura_cliente (estado);

create table pago_cliente (
  id uuid primary key default gen_random_uuid(),
  factura_id uuid not null references factura_cliente(id) on delete cascade,
  fecha date not null default current_date,
  valor numeric(16, 2) not null check (valor > 0),   -- lo recibido, con IVA y neto de retenciones
  retenciones numeric(16, 2) not null default 0,     -- lo que el cliente retuvo y cuenta como pagado
  referencia text,
  registrado_por uuid references usuario(id) on delete set null,
  creado_en timestamptz not null default now()
);
create index on pago_cliente (factura_id);

alter table factura_cliente enable row level security;
alter table pago_cliente enable row level security;
create policy factura_cliente_lectura on factura_cliente for select to authenticated using (mi_rol() in ('admin', 'gerente', 'controller', 'comercial', 'contabilidad'));
create policy pago_cliente_lectura on pago_cliente for select to authenticated using (mi_rol() in ('admin', 'gerente', 'controller', 'comercial', 'contabilidad'));
revoke insert, update, delete on factura_cliente, pago_cliente from anon, authenticated;
