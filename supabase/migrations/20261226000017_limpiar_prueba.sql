-- Borra los datos de prueba: clientes y proveedores con "(prueba)" en el nombre, los proyectos de esos clientes
-- o marcados como prueba, y todo lo que cuelga de ellos. Lo llama un socio al terminar la presentación.
create or replace function limpiar_datos_prueba() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  proyectos uuid[];
  r jsonb := '{}'::jsonb;
  n int;
begin
  select coalesce(array_agg(p.id), '{}') into proyectos
  from proyecto p left join cliente c on c.id = p.cliente_id
  where p.nombre ilike '%(prueba)%' or p.codigo ilike 'PRUEBA-%' or c.nombre ilike '%(prueba)%';

  delete from anticipo where proyecto_id = any(proyectos);
  get diagnostics n = row_count; r := r || jsonb_build_object('anticipos', n);
  -- Lo demás del proyecto (partidas, costos, órdenes, facturas, cierres, horas, tareas, bitácora) se borra en cascada.
  delete from proyecto where id = any(proyectos);
  get diagnostics n = row_count; r := r || jsonb_build_object('proyectos', n);
  delete from registro_hora where cliente_id in (select id from cliente where nombre ilike '%(prueba)%');
  delete from cliente where nombre ilike '%(prueba)%';
  get diagnostics n = row_count; r := r || jsonb_build_object('clientes', n);
  update partida set proveedor_id = null where proveedor_id in (select id from proveedor where razon_social ilike '%(prueba)%');
  delete from proveedor where razon_social ilike '%(prueba)%';
  get diagnostics n = row_count; r := r || jsonb_build_object('proveedores', n);
  -- Los resúmenes diarios del agente hablan de los proyectos de prueba; se vuelven a generar.
  delete from tablero_diario;
  return r;
end $$;
revoke all on function limpiar_datos_prueba() from public, anon, authenticated;
