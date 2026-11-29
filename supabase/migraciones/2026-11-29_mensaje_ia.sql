-- Borrador de mensaje de WhatsApp por lead (generado con IA, lo revisa y envía el consultor).
-- Aplicar una vez en el SQL Editor de Supabase. Es seguro repetirlo.
alter table public.leads add column if not exists mensaje_ia jsonb null;
alter table public.leads add column if not exists mensaje_ia_fecha timestamp with time zone null;
