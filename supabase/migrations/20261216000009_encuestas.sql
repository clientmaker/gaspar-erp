-- Encuesta de satisfacción (NPS) al cliente al cerrar el proyecto. Se responde por un enlace con token, sin cuenta.
create table encuesta (
  id uuid primary key default gen_random_uuid(),
  proyecto_id uuid not null references proyecto(id) on delete cascade,
  token text not null unique default encode(gen_random_bytes(18), 'hex'),
  nombre text,
  correo text,
  enviada_en timestamptz,
  respondida_en timestamptz,
  nota smallint check (nota between 0 and 10),            -- ¿qué tan probable es que nos recomiende?
  calidad smallint check (calidad between 1 and 5),       -- producción y calidad del evento
  servicio smallint check (servicio between 1 and 5),     -- atención del equipo
  comentario text,
  creado_por uuid references usuario(id) on delete set null,
  creado_en timestamptz not null default now()
);
create index on encuesta (proyecto_id);

alter table config_sistema add column nps_automatico boolean not null default false;

alter table encuesta enable row level security;
create policy encuesta_lectura on encuesta for select to authenticated using (mi_rol() in ('admin', 'gerente', 'controller', 'comercial', 'contabilidad'));
revoke insert, update, delete on encuesta from anon, authenticated;
