-- Pruebas de permisos (RLS). Se corren con scripts/probar-db.sh sobre un Postgres local.
\set ON_ERROR_STOP 1
insert into auth.users (id) values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b'), ('00000000-0000-0000-0000-00000000000c');
insert into usuario (id, correo, nombre, rol) values
  ('00000000-0000-0000-0000-00000000000a', 'a@x.co', 'Controller', 'controller'),
  ('00000000-0000-0000-0000-00000000000b', 'b@x.co', 'Campo 1', 'produccion'),
  ('00000000-0000-0000-0000-00000000000c', 'c@x.co', 'Campo 2', 'produccion');
insert into proyecto (id, nombre, estado) values ('00000000-0000-0000-0000-0000000000f1', 'Prueba', 'aprobado');
insert into partida (proyecto_id, seccion, concepto) values ('00000000-0000-0000-0000-0000000000f1', 'GENERAL', 'Tarima');
insert into costo (proyecto_id, origen, concepto, valor, registrado_por) values
  ('00000000-0000-0000-0000-0000000000f1', 'viatico', 'Almuerzo', 10000, '00000000-0000-0000-0000-00000000000b'),
  ('00000000-0000-0000-0000-0000000000f1', 'viatico', 'Taxi', 20000, '00000000-0000-0000-0000-00000000000c');

create function pg_temp.esperar(nombre text, obtenido bigint, esperado bigint) returns void language plpgsql as $$
begin
  if obtenido <> esperado then raise exception 'FALLA %: % en vez de %', nombre, obtenido, esperado; end if;
  raise notice 'ok %', nombre;
end $$;

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select pg_temp.esperar('controller ve todos los costos', (select count(*) from costo), 2);
select pg_temp.esperar('controller ve partidas', (select count(*) from partida), 1);
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select pg_temp.esperar('campo ve solo sus costos', (select count(*) from costo), 1);
select pg_temp.esperar('campo no ve el presupuesto', (select count(*) from partida), 0);
select pg_temp.esperar('campo no ve config Siigo', (select count(*) from config_siigo), 0);
set request.jwt.claim.sub = '';
select pg_temp.esperar('sin sesión no ve proyectos', (select count(*) from proyecto), 0);
do $$ begin
  insert into costo (proyecto_id, origen, concepto, valor) values ('00000000-0000-0000-0000-0000000000f1', 'viatico', 'x', 1);
  raise exception 'FALLA: authenticated pudo insertar';
exception when insufficient_privilege then raise notice 'ok nadie escribe desde el navegador';
end $$;
reset role;

-- Limpieza de datos de prueba: borra solo lo marcado como prueba.
do $$
declare cp uuid; cr uuid; pv uuid; r jsonb;
begin
  insert into cliente (nombre) values ('Acme (prueba)') returning id into cp;
  insert into cliente (nombre) values ('Cliente real') returning id into cr;
  insert into proveedor (razon_social) values ('Luces S.A.S. (prueba)') returning id into pv;
  insert into proyecto (nombre, estado, cliente_id) values ('Evento de prueba', 'aprobado', cp);
  insert into proyecto (nombre, estado, cliente_id) values ('Evento real', 'aprobado', cr);
  insert into partida (proyecto_id, seccion, concepto, proveedor_id) select id, 'GENERAL', 'Luces', pv from proyecto where nombre = 'Evento real';
  insert into trafico_tarea (proyecto_id, titulo) select id, 'x' from proyecto where nombre = 'Evento de prueba';
  r := limpiar_datos_prueba();
  if exists (select 1 from proyecto where nombre = 'Evento de prueba') or exists (select 1 from cliente where id = cp) or exists (select 1 from proveedor where id = pv) then raise exception 'FALLA: quedaron datos de prueba'; end if;
  if not exists (select 1 from proyecto where nombre = 'Evento real') or not exists (select 1 from cliente where id = cr) then raise exception 'FALLA: borró datos reales'; end if;
  if exists (select 1 from trafico_tarea) then raise exception 'FALLA: quedaron tareas de prueba'; end if;
  raise notice 'ok limpieza de prueba %', r;
end $$;

-- Actividad: nadie la lee desde el navegador (solo el servidor).
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
do $$ begin
  if exists (select 1 from ingreso) or exists (select 1 from gasparin_mensaje) then raise exception 'FALLA: se ve actividad desde el navegador'; end if;
  raise notice 'ok actividad solo en el servidor';
end $$;
reset role;
