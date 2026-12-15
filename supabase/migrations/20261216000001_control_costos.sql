-- Control de costos por partida: fuente del costo, cotizaciones, tope fijado al aprobar y configuración del sistema.
-- El rol gerente se agrega aquí y se usa en la migración siguiente (un valor nuevo de enum no se usa en la misma transacción).
alter type rol_usuario add value if not exists 'gerente';

create type fuente_costo as enum ('estimado', 'cotizado');

-- Cotizaciones de proveedores adjuntas a un proyecto; la IA las lee y propone a qué partida va cada ítem.
create table cotizacion (
  id uuid primary key default gen_random_uuid(),
  proyecto_id uuid not null references proyecto(id) on delete cascade,
  proveedor text,
  nit text,
  documento text,
  fecha date,
  total numeric(16, 2),
  archivo_path text not null,
  lectura_ia jsonb,
  creado_por uuid references usuario(id) on delete set null,
  creado_en timestamptz not null default now()
);
create index on cotizacion (proyecto_id);

alter table partida
  add column fuente_costo fuente_costo,
  add column cotizacion_id uuid references cotizacion(id) on delete set null,
  add column tope_costo numeric(16, 2);   -- costo total aprobado al pasar a producción

alter table proyecto
  add column costo_aprobado numeric(16, 2),
  add column margen_aprobado numeric(7, 4);

update partida set fuente_costo = 'estimado' where costo_unitario > 0 and fuente_costo is null;

-- Configuración general: una sola fila. Solo la cambian el administrador y el gerente general.
create table config_sistema (
  id boolean primary key default true check (id),
  margen_minimo numeric(6, 4),                    -- null: pendiente de definir con Gaspar
  bloquear_bajo_margen boolean not null default false,
  tolerancia_pct numeric(6, 4) not null default 0.05,
  tolerancia_valor numeric(16, 2) not null default 0,
  dias_entrevista int not null default 3,
  dias_propuesta int not null default 15,
  dias_evento_proximo int not null default 7,
  dias_cierre int not null default 30,
  dias_legalizacion int not null default 3,
  actualizado_por uuid references usuario(id) on delete set null,
  actualizado_en timestamptz not null default now()
);
insert into config_sistema (id) values (true) on conflict do nothing;

alter table cotizacion enable row level security;
alter table config_sistema enable row level security;
revoke insert, update, delete on cotizacion, config_sistema from anon, authenticated;
