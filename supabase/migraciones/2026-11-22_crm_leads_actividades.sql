-- CRM (fase 1): leads unificados (prospección, survey y manuales) y su historial de actividades.
-- Aplicar una vez en el SQL Editor de Supabase. Es seguro repetirlo (if not exists / or replace).

-- ── Leads: un negocio del nicho con el que se está conversando ──────────────
create table if not exists public.leads (
  id uuid not null default gen_random_uuid(),
  proyecto_id bigint not null,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now(),
  origen text not null default 'manual'::text,
  etapa text not null default 'nuevo'::text,
  motivo_perdida text null,
  -- Clave anti-duplicados dentro del proyecto: tel:<dígitos> | web:<dominio> | nombre:<nombre normalizado>
  clave_dedupe text not null,
  nombre_negocio text not null,
  contacto_nombre text null,
  telefono text null,
  -- true = móvil (WhatsApp probable) · false = fijo · null = no se pudo determinar
  whatsapp_probable boolean null,
  email text null,
  sitio_web text null,
  direccion text null,
  redes jsonb not null default '{}'::jsonb,              -- { instagram, facebook, linkedin } (enriquecimiento, fase 1.5)
  score integer null,                                    -- score_calificacion del Agente 3
  gancho text null,                                      -- gancho_personalizado del Agente 3
  datos_prospeccion jsonb not null default '{}'::jsonb,  -- rating, reseñas, motivo, fuente…
  proxima_accion text null,
  proxima_accion_fecha date null,
  valor_estimado numeric(12, 2) null,
  moneda text null,
  diagnostico_id uuid null,
  constraint leads_pkey primary key (id),
  constraint leads_proyecto_id_fkey foreign key (proyecto_id) references "Proyectos" (id) on delete cascade,
  constraint leads_diagnostico_id_fkey foreign key (diagnostico_id) references diagnosticos_clientes (id) on delete set null,
  constraint leads_diagnostico_id_key unique (diagnostico_id),
  constraint leads_clave_dedupe_key unique (proyecto_id, clave_dedupe),
  -- Deben coincidir con ORIGENES / ETAPAS en dashboard/src/lib/crm/tipos.ts
  constraint leads_origen_check check (origen = any (array['prospeccion', 'diagnostico', 'manual']::text[])),
  constraint leads_etapa_check check (
    etapa = any (array['nuevo', 'contactado', 'respondio', 'reunion', 'propuesta_enviada', 'ganado', 'perdido']::text[])
  )
) tablespace pg_default;

create index if not exists idx_leads_proyecto_id on public.leads using btree (proyecto_id);
create index if not exists idx_leads_etapa on public.leads using btree (etapa);
create index if not exists idx_leads_proxima_accion_fecha on public.leads using btree (proxima_accion_fecha);

drop trigger if exists trg_leads_updated_at on public.leads;
create trigger trg_leads_updated_at
  before update on public.leads
  for each row execute function public.set_updated_at();

-- ── Actividades: historial de cada lead ─────────────────────────────────────
create table if not exists public.actividades (
  id uuid not null default gen_random_uuid(),
  lead_id uuid not null,
  created_at timestamp with time zone not null default now(),
  tipo text not null,
  descripcion text null,
  datos jsonb not null default '{}'::jsonb,  -- ej. { desde, hasta } en cambio_etapa; { mensaje } en whatsapp
  constraint actividades_pkey primary key (id),
  constraint actividades_lead_id_fkey foreign key (lead_id) references leads (id) on delete cascade,
  -- Debe coincidir con TIPOS_ACTIVIDAD en dashboard/src/lib/crm/tipos.ts
  constraint actividades_tipo_check check (
    tipo = any (array['nota', 'whatsapp', 'llamada', 'email', 'reunion', 'cambio_etapa', 'diagnostico', 'importacion']::text[])
  )
) tablespace pg_default;

create index if not exists idx_actividades_lead_id_fecha on public.actividades using btree (lead_id, created_at desc);

-- ── Permisos (solo el servidor del dashboard, con service_role) ─────────────
grant select, insert, update, delete on public.leads to service_role;
grant select, insert, update, delete on public.actividades to service_role;
