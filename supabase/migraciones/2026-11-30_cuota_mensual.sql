-- Cuota mensual recurrente de HablaHora (idempotente; ejecutar en el SQL Editor de Supabase).
-- clientes: plan, cuota neta mensual (misma moneda que el contrato) e inicio del cobro.
-- pagos: tipo (hito de implementación | mensualidad) y periodo YYYY-MM, único por cliente en mensualidades.

alter table public.clientes add column if not exists plan_hablahora text null;
alter table public.clientes add column if not exists cuota_mensual numeric(12, 2) null;
alter table public.clientes add column if not exists inicio_cuota date null;

alter table public.clientes drop constraint if exists clientes_plan_hablahora_check;
-- Debe coincidir con PLAN_IDS en dashboard/src/lib/hablahora/planes.ts
alter table public.clientes add constraint clientes_plan_hablahora_check
  check (plan_hablahora is null or plan_hablahora = any (array['esencial', 'profesional', 'avanzado']::text[]));
alter table public.clientes drop constraint if exists clientes_cuota_mensual_check;
alter table public.clientes add constraint clientes_cuota_mensual_check check (cuota_mensual is null or cuota_mensual >= 0);

alter table public.pagos add column if not exists tipo text not null default 'hito';
alter table public.pagos add column if not exists periodo text null;

alter table public.pagos drop constraint if exists pagos_tipo_check;
-- Debe coincidir con TIPOS_PAGO en dashboard/src/lib/clientes/tipos.ts
alter table public.pagos add constraint pagos_tipo_check check (tipo = any (array['hito', 'mensualidad']::text[]));
alter table public.pagos drop constraint if exists pagos_periodo_check;
alter table public.pagos add constraint pagos_periodo_check check (periodo is null or periodo ~ '^\d{4}-(0[1-9]|1[0-2])$');

create unique index if not exists idx_pagos_mensualidad_periodo
  on public.pagos using btree (cliente_id, periodo) where tipo = 'mensualidad';

-- Los GRANT existentes sobre clientes y pagos ya cubren las columnas nuevas.
