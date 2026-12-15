-- Cierre del proyecto: acta con la decisión sobre cada saldo de orden de compra, aprobaciones y resultado final.
alter table orden_compra
  add column cierre_decision text check (cierre_decision in ('provisionar', 'liberar')),
  add column cierre_nota text;

create table cierre_proyecto (
  proyecto_id uuid primary key references proyecto(id) on delete cascade,
  notas text,                                   -- lecciones aprendidas y observaciones del cierre
  aprobaciones jsonb not null default '[]',     -- [{rol, usuario_id, nombre, fecha}]
  resultado jsonb,                              -- foto del P&G al cerrar
  cerrado_por uuid references usuario(id) on delete set null,
  cerrado_en timestamptz,
  actualizado_en timestamptz not null default now()
);

alter table cierre_proyecto enable row level security;
create policy cierre_lectura on cierre_proyecto for select to authenticated using (mi_rol() in ('admin', 'gerente', 'controller', 'comercial', 'contabilidad'));
revoke insert, update, delete on cierre_proyecto from anon, authenticated;
