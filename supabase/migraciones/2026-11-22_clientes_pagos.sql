-- Fase 3.1 (nivel cliente): clientes (un lead ganado), su onboarding y sus pagos por hitos.
-- Aplicar una vez en el SQL Editor de Supabase. Es seguro repetirlo (if not exists).

-- ── Clientes ────────────────────────────────────────────────────────────────
create table if not exists public.clientes (
  id uuid not null default gen_random_uuid(),
  proyecto_id bigint not null,
  lead_id uuid null,
  diagnostico_id uuid null,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now(),
  estado text not null default 'onboarding'::text,
  nombre_negocio text not null,
  razon_social text null,
  identificador_fiscal text null,        -- RUT, RUC, NIT, CUIT…
  contacto_nombre text null,
  email text null,
  telefono text null,
  direccion text null,
  fecha_inicio date null,
  alcance text null,                      -- lo contratado, en texto libre
  monto_total numeric(12, 2) null,
  moneda text null,
  condiciones_pago text null,
  notas text null,
  -- Lista de verificación: [{ id, hecho, fecha?, texto? }]. Los id estándar se traducen en la interfaz;
  -- las tareas añadidas a mano llevan su propio texto.
  onboarding jsonb not null default '[]'::jsonb,
  constraint clientes_pkey primary key (id),
  constraint clientes_proyecto_id_fkey foreign key (proyecto_id) references "Proyectos" (id) on delete cascade,
  constraint clientes_lead_id_fkey foreign key (lead_id) references leads (id) on delete set null,
  constraint clientes_diagnostico_id_fkey foreign key (diagnostico_id) references diagnosticos_clientes (id) on delete set null,
  constraint clientes_lead_id_key unique (lead_id),
  -- Debe coincidir con ESTADOS_CLIENTE en dashboard/src/lib/clientes/tipos.ts
  constraint clientes_estado_check check (
    estado = any (array['onboarding', 'construccion', 'piloto', 'activo', 'pausado', 'terminado']::text[])
  )
) tablespace pg_default;

create index if not exists idx_clientes_proyecto_id on public.clientes using btree (proyecto_id);
create index if not exists idx_clientes_estado on public.clientes using btree (estado);

drop trigger if exists trg_clientes_updated_at on public.clientes;
create trigger trg_clientes_updated_at
  before update on public.clientes
  for each row execute function public.set_updated_at();

-- ── Pagos (hitos de cobro) ──────────────────────────────────────────────────
create table if not exists public.pagos (
  id uuid not null default gen_random_uuid(),
  cliente_id uuid not null,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now(),
  concepto text not null,
  monto numeric(12, 2) not null,
  moneda text null,
  fecha_vencimiento date null,
  estado text not null default 'pendiente'::text,
  fecha_pago date null,
  metodo text null,                       -- transferencia, tarjeta, Yape…
  referencia text null,                   -- nº de factura, de operación…
  notas text null,
  constraint pagos_pkey primary key (id),
  constraint pagos_cliente_id_fkey foreign key (cliente_id) references clientes (id) on delete cascade,
  constraint pagos_monto_check check (monto >= 0),
  -- Debe coincidir con ESTADOS_PAGO en dashboard/src/lib/clientes/tipos.ts
  constraint pagos_estado_check check (estado = any (array['pendiente', 'pagado', 'anulado']::text[]))
) tablespace pg_default;

create index if not exists idx_pagos_cliente_id on public.pagos using btree (cliente_id);
create index if not exists idx_pagos_vencimiento on public.pagos using btree (fecha_vencimiento);

drop trigger if exists trg_pagos_updated_at on public.pagos;
create trigger trg_pagos_updated_at
  before update on public.pagos
  for each row execute function public.set_updated_at();

-- ── Permisos (solo el servidor del dashboard, con service_role) ─────────────
grant select, insert, update, delete on public.clientes to service_role;
grant select, insert, update, delete on public.pagos to service_role;
