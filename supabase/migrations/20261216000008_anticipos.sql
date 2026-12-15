-- Anticipos a empleados y reembolsos.
-- Flujo: la persona lo solicita → el controller lo aprueba → contabilidad lo entrega → la persona legaliza
-- sus gastos contra el anticipo → contabilidad cierra el saldo (reintegro o reembolso).
-- Un gasto legalizado sin anticipo que la persona pagó de su bolsillo queda como reembolso pendiente.
create type estado_anticipo as enum ('solicitado', 'aprobado', 'entregado', 'legalizado', 'rechazado');

create table anticipo (
  id uuid primary key default gen_random_uuid(),
  numero int generated always as identity unique,
  usuario_id uuid not null references usuario(id) on delete cascade,
  proyecto_id uuid references proyecto(id) on delete set null,
  concepto text not null,
  valor numeric(16, 2) not null check (valor > 0),
  estado estado_anticipo not null default 'solicitado',
  necesita_para date,
  motivo_rechazo text,
  referencia_entrega text,
  cierre_nota text,
  solicitado_en timestamptz not null default now(),
  aprobado_por uuid references usuario(id) on delete set null,
  aprobado_en timestamptz,
  entregado_por uuid references usuario(id) on delete set null,
  entregado_en timestamptz,
  legalizado_en timestamptz
);
create index on anticipo (usuario_id);
create index on anticipo (estado);

alter table costo
  add column anticipo_id uuid references anticipo(id) on delete set null,
  add column reembolsable boolean not null default false,   -- lo pagó la persona y se le debe devolver
  add column reembolsado_en timestamptz,
  add column reembolso_referencia text;
create index on costo (anticipo_id);

alter table anticipo enable row level security;
create policy anticipo_lectura on anticipo for select to authenticated using (usuario_id = auth.uid() or mi_rol() in ('admin', 'gerente', 'controller', 'contabilidad'));
revoke insert, update, delete on anticipo from anon, authenticated;
