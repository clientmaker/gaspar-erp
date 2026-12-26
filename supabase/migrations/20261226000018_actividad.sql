-- Actividad de los usuarios en la etapa de validación: ingresos y conversación completa con Gasparín.

-- Cada vez que alguien abre el sistema (una vez por sesión del navegador), con el dispositivo.
create table ingreso (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references usuario(id) on delete cascade,
  dispositivo text not null check (dispositivo in ('computador', 'tablet', 'celular')),
  ancho int,
  alto int,
  navegador text,
  ruta text,
  bloqueado boolean not null default false,   -- entró desde una pantalla pequeña y vio el aviso de usar computador
  creado_en timestamptz not null default now()
);
alter table ingreso enable row level security;
create index ingreso_usuario on ingreso (usuario_id, creado_en desc);

-- Historial completo de la conversación con Gasparín (gasparin_conversacion guarda solo los últimos mensajes).
create table gasparin_mensaje (
  id bigint generated always as identity primary key,
  usuario_id uuid not null references usuario(id) on delete cascade,
  rol text not null check (rol in ('usuario', 'gasparin')),
  texto text not null,
  ruta text,
  tipo text not null default 'chat' check (tipo in ('chat', 'pregunta', 'comentario')),
  pantalla text,                              -- en las preguntas activas, la pantalla sobre la que se preguntó
  creado_en timestamptz not null default now()
);
alter table gasparin_mensaje enable row level security;
create index gasparin_mensaje_usuario on gasparin_mensaje (usuario_id, id);

-- Lo que ya había en las conversaciones pasa al historial.
insert into gasparin_mensaje (usuario_id, rol, texto, ruta, creado_en)
select c.usuario_id, m->>'rol', m->>'texto', m->>'ruta', coalesce((m->>'en')::timestamptz, c.actualizado_en)
from gasparin_conversacion c, jsonb_array_elements(c.mensajes) m
where m->>'rol' in ('usuario', 'gasparin') and coalesce(m->>'texto', '') <> '';
