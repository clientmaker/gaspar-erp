-- Órdenes de compra: una por proveedor, armadas desde las partidas del presupuesto al pasar a producción.
-- Se emiten en Siigo (se guarda su número) y las facturas se cruzan contra ellas; el saldo es la provisión de costo.
create type estado_oc as enum ('borrador', 'emitida', 'anulada');

create table orden_compra (
  id uuid primary key default gen_random_uuid(),
  numero int generated always as identity unique,
  proyecto_id uuid not null references proyecto(id) on delete cascade,
  proveedor text not null,
  nit text,
  estado estado_oc not null default 'borrador',
  numero_siigo text,
  notas text,
  creado_por uuid references usuario(id) on delete set null,
  creado_en timestamptz not null default now(),
  emitida_por uuid references usuario(id) on delete set null,
  emitida_en timestamptz,
  anulada_en timestamptz
);
create index on orden_compra (proyecto_id);

create table orden_compra_item (
  id uuid primary key default gen_random_uuid(),
  orden_id uuid not null references orden_compra(id) on delete cascade,
  partida_id uuid references partida(id) on delete set null,
  descripcion text not null,
  cantidad numeric(14, 2) not null default 1,
  dias numeric(10, 2) not null default 1,
  valor_unitario numeric(16, 2) not null default 0,
  valor_total numeric(16, 2) not null default 0
);
create index on orden_compra_item (orden_id);
create index on orden_compra_item (partida_id);

-- Datos de Gaspar que van en el encabezado de la orden.
alter table config_sistema
  add column empresa_razon_social text,
  add column empresa_nit text,
  add column empresa_direccion text,
  add column oc_condiciones text;

alter table orden_compra enable row level security;
alter table orden_compra_item enable row level security;
create policy orden_compra_lectura on orden_compra for select to authenticated using (mi_rol() is not null and mi_rol() <> 'produccion');
create policy orden_compra_item_lectura on orden_compra_item for select to authenticated using (mi_rol() is not null and mi_rol() <> 'produccion');
revoke insert, update, delete on orden_compra, orden_compra_item from anon, authenticated;
