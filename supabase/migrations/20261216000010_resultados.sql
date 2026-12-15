-- Resultados del evento: indicadores con meta (leads, visitas, escaneos…), cargados a mano, por CSV o por API.
create table indicador_evento (
  id uuid primary key default gen_random_uuid(),
  proyecto_id uuid not null references proyecto(id) on delete cascade,
  nombre text not null,
  valor numeric(16, 2) not null default 0,
  meta numeric(16, 2),
  unidad text,
  fuente text not null default 'manual' check (fuente in ('manual', 'csv', 'api')),
  orden int not null default 0,
  actualizado_en timestamptz not null default now(),
  unique (proyecto_id, nombre)
);
create index on indicador_evento (proyecto_id);

-- Llave para que sistemas externos (asesor virtual, lectores de QR) reporten resultados del proyecto.
alter table proyecto add column token_resultados text unique;

alter table indicador_evento enable row level security;
create policy indicador_lectura on indicador_evento for select to authenticated using (mi_rol() is not null);
revoke insert, update, delete on indicador_evento from anon, authenticated;
