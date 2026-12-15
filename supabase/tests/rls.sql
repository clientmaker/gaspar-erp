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
