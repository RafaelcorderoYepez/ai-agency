-- Fase 3.2: propuesta personalizada con IA (Agente 4.2) guardada en el lead, y reglas de integridad
-- lead ↔ cliente. Aplicar una vez en el SQL Editor de Supabase. Es seguro repetirlo.

-- ── Propuesta personalizada en el lead (el cliente la hereda por lead_id) ─────
alter table public.leads add column if not exists propuesta_ia jsonb null;
alter table public.leads add column if not exists propuesta_ia_fecha timestamp with time zone null;

-- ── Todo cliente viene de un lead del CRM, y un lead que es cliente no se puede borrar ──
-- (antes: lead_id opcional y "on delete set null", que dejaba clientes huérfanos al borrar el lead)
alter table public.clientes alter column lead_id set not null;
alter table public.clientes drop constraint if exists clientes_lead_id_fkey;
alter table public.clientes
  add constraint clientes_lead_id_fkey foreign key (lead_id) references leads (id) on delete restrict;
