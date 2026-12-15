-- El gerente general ve lo mismo que el administrador.
drop policy config_siigo_lectura on config_siigo;
create policy config_siigo_lectura on config_siigo for select to authenticated using (mi_rol() in ('admin', 'gerente', 'controller', 'contabilidad'));
drop policy costo_lectura on costo;
create policy costo_lectura on costo for select to authenticated using (
  mi_rol() in ('admin', 'gerente', 'controller', 'comercial', 'contabilidad') or (mi_rol() = 'produccion' and registrado_por = auth.uid())
);
drop policy exportacion_lectura on exportacion_siigo;
create policy exportacion_lectura on exportacion_siigo for select to authenticated using (mi_rol() in ('admin', 'gerente', 'controller', 'contabilidad'));
drop policy tablero_lectura on tablero_diario;
create policy tablero_lectura on tablero_diario for select to authenticated using (mi_rol() in ('admin', 'gerente', 'controller'));
drop policy consumo_lectura on consumo_ia;
create policy consumo_lectura on consumo_ia for select to authenticated using (mi_rol() in ('admin', 'gerente'));
create policy cotizacion_lectura on cotizacion for select to authenticated using (mi_rol() is not null and mi_rol() <> 'produccion');
create policy config_sistema_lectura on config_sistema for select to authenticated using (mi_rol() in ('admin', 'gerente', 'controller'));
