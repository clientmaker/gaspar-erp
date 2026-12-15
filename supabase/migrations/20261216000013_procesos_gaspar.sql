-- Procesos de Gaspar (PDF de procesos y Excel de presupuesto, diciembre 2026).

-- Anticipos: tipo según el formulario de Gaspar y doble aprobación (Controlling y aprobador del gasto).
alter table anticipo
  add column tipo text check (tipo in ('cargo_cliente', 'cargo_agencia', 'viaticos_cliente', 'viaticos_agencia')),
  add column aprobador_id uuid references usuario(id) on delete set null,
  add column validado_por uuid references usuario(id) on delete set null,
  add column validado_en timestamptz;

-- Compras con tarjeta de crédito: de quién es la tarjeta y quién autorizó la compra.
alter table costo
  add column tarjeta_titular text,
  add column autorizado_por uuid references usuario(id) on delete set null;

-- Comisión por referencia de cliente: si aplica, el % y las partidas que no entran en la base.
alter table proyecto
  add column comision_referido boolean not null default false,
  add column comision_pct numeric not null default 0.15 check (comision_pct >= 0 and comision_pct < 1);
alter table partida add column excluir_comision boolean not null default false;

-- Cierre mensual (día 28): ingreso a provisionar por proyecto en ejecución, enviado a contabilidad.
create table provision_ingreso (
  id uuid primary key default gen_random_uuid(),
  periodo text not null check (periodo ~ '^\d{4}-\d{2}$'),
  proyecto_id uuid not null references proyecto(id) on delete cascade,
  costo_acumulado numeric not null,
  ingreso_facturado numeric not null,
  anticipos numeric not null,
  provision numeric not null,          -- ingreso a provisionar (+) o a diferir (−) para que la utilidad quede en cero
  reclasificar numeric not null,       -- parte que sale de anticipos ya facturados
  enviado_por uuid references usuario(id) on delete set null,
  enviado_en timestamptz not null default now(),
  unique (periodo, proyecto_id)
);
alter table provision_ingreso enable row level security;
create policy provision_ingreso_lectura on provision_ingreso for select to authenticated
  using (mi_rol() in ('admin', 'gerente', 'controller', 'contabilidad'));

-- Cierre del proyecto según el calendario de Gaspar.
alter table cierre_proyecto
  add column ocs_recibidas boolean not null default false,
  add column provisiones_cruzadas boolean not null default false,
  add column pantallazo_path text;
