-- Horas del equipo por proyecto. El costo por hora de cada persona lo define administración;
-- cada registro guarda el costo vigente para que los cambios posteriores no muevan la historia.
alter table usuario add column costo_hora numeric(12, 2);

create table registro_hora (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references usuario(id) on delete cascade,
  proyecto_id uuid references proyecto(id) on delete cascade,   -- null: trabajo interno o comercial sin proyecto
  cliente_id uuid references cliente(id) on delete set null,     -- para horas comerciales de un cliente sin proyecto
  fecha date not null default current_date,
  horas numeric(5, 2) not null check (horas > 0 and horas <= 24),
  actividad text not null default 'produccion',
  nota text,
  costo_hora numeric(12, 2) not null default 0,
  creado_en timestamptz not null default now()
);
create index on registro_hora (usuario_id, fecha);
create index on registro_hora (proyecto_id);
create index on registro_hora (cliente_id);

alter table registro_hora enable row level security;
create policy horas_propias on registro_hora for select to authenticated using (usuario_id = auth.uid() or mi_rol() in ('admin', 'gerente', 'controller'));
revoke insert, update, delete on registro_hora from anon, authenticated;
