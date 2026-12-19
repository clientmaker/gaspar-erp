-- Gasparín: agente que guía, enseña y recoge feedback dentro del sistema.

-- Conversación de cada usuario con Gasparín (una por usuario; se recorta a los últimos mensajes).
create table gasparin_conversacion (
  usuario_id uuid primary key references usuario(id) on delete cascade,
  mensajes jsonb not null default '[]'::jsonb,   -- [{rol: 'usuario'|'gasparin', texto, ruta, en}]
  actualizado_en timestamptz not null default now()
);
alter table gasparin_conversacion enable row level security;
create policy gasparin_conversacion_propia on gasparin_conversacion for select to authenticated
  using (usuario_id = auth.uid());

-- Avance de cada usuario en cada recorrido (presentación inicial y novedades).
create table gasparin_recorrido (
  usuario_id uuid not null references usuario(id) on delete cascade,
  recorrido text not null,
  paso int not null default 0,
  estado text not null default 'en_curso' check (estado in ('en_curso', 'terminado', 'descartado')),
  iniciado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  primary key (usuario_id, recorrido)
);
alter table gasparin_recorrido enable row level security;
create policy gasparin_recorrido_propio on gasparin_recorrido for select to authenticated
  using (usuario_id = auth.uid());

-- Feedback de los usuarios, por pantalla.
create table feedback (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid references usuario(id) on delete set null,
  ruta text,
  tipo text not null check (tipo in ('opinion', 'idea', 'error', 'duda')),
  texto text not null,
  recorrido text,
  paso int,
  revisado boolean not null default false,
  creado_en timestamptz not null default now()
);
alter table feedback enable row level security;
create policy feedback_lectura on feedback for select to authenticated
  using (usuario_id = auth.uid() or mi_rol() = 'admin');
create index feedback_creado on feedback (creado_en desc);
