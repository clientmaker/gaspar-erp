-- Socio líder por cliente: aprueba la propuesta antes de enviarla, valida márgenes altos y aprueba sobrecostos.
alter table cliente add column socio_id uuid references usuario(id) on delete set null;
alter table proyecto
  add column socio_aprobo_por uuid references usuario(id) on delete set null,
  add column socio_aprobo_en timestamptz;
alter table config_sistema add column margen_validar numeric check (margen_validar is null or (margen_validar > 0 and margen_validar < 1));
-- Valores que definió Gaspar (respuesta de Alex Silva, diciembre 2026).
update config_sistema set margen_minimo = 0.26, margen_validar = 0.35, bloquear_bajo_margen = false, tolerancia_pct = 0.05;
-- Las propuestas que ya estaban presentadas se toman como aprobadas: ya salieron al cliente.
update proyecto set socio_aprobo_en = presentado_en where estado <> 'borrador' and presentado_en is not null;
