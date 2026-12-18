-- Modo vendedor: ficha opcional de lo que vende la empresa que usa la herramienta para prospectar.
-- Los agentes 1, 2 y 4 y los borradores de WhatsApp la leen; null = comportamiento de agencia de siempre.
alter table public."Proyectos" add column if not exists oferta jsonb null;
comment on column public."Proyectos".oferta is 'Ficha del vendedor: { nombre_comercial, que_vende, servicios[], diferenciadores[], zona, condiciones }';
