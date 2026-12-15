-- Embudo comercial: por qué se pierde una propuesta y cuándo.
alter table proyecto
  add column motivo_perdida text,
  add column perdido_en timestamptz;
