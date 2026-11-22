-- Amplía los estados de diagnosticos_clientes para distinguir ganado/perdido (antes solo 'cerrado').
-- 'cerrado' se mantiene para no invalidar filas existentes.
-- Aplicar una vez en el SQL Editor de Supabase. Es seguro repetirlo.
alter table public.diagnosticos_clientes drop constraint if exists diagnosticos_clientes_estado_check;
alter table public.diagnosticos_clientes add constraint diagnosticos_clientes_estado_check check (
  estado = any (array['nuevo', 'en_revision', 'propuesta_enviada', 'ganado', 'perdido', 'cerrado']::text[])
);
