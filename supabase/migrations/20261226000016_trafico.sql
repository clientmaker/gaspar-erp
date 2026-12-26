-- Tráfico: las tareas y entregas de cada proyecto, con responsable, fecha y estado.
-- Es la base de la reunión semanal de tráfico. Versión genérica mientras llega el formato de Gaspar.
create table trafico_tarea (
  id uuid primary key default gen_random_uuid(),
  proyecto_id uuid references proyecto(id) on delete cascade,  -- nulo: tarea interna
  titulo text not null,
  notas text,
  area text not null default 'produccion' check (area in ('cuentas', 'creatividad', 'produccion', 'logistica', 'administrativo')),
  responsable_id uuid references usuario(id) on delete set null,
  fecha_entrega date,
  prioridad text not null default 'media' check (prioridad in ('alta', 'media', 'baja')),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'en_curso', 'en_revision', 'bloqueada', 'lista')),
  creado_por uuid references usuario(id) on delete set null,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  terminada_en timestamptz
);
create index if not exists trafico_tarea_proyecto on trafico_tarea (proyecto_id);
create index if not exists trafico_tarea_responsable on trafico_tarea (responsable_id);
create index if not exists trafico_tarea_estado on trafico_tarea (estado, fecha_entrega);

alter table trafico_tarea enable row level security;
create policy trafico_lectura on trafico_tarea for select to authenticated using (true);
