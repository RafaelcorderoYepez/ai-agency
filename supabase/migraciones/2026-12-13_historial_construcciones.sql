-- Historial de entregables del Agente 5.3: cada vez que clientes.construccion cambia, se guarda la versión anterior.
-- Lo hace un trigger, así ningún camino (n8n, dashboard o a mano) puede sobrescribir sin dejar copia. Se conservan 10 por cliente.
-- Se puede ejecutar más de una vez.

create table if not exists public.construcciones_historial (
  id uuid not null default gen_random_uuid(),
  cliente_id uuid not null,
  created_at timestamptz not null default clock_timestamp(),   -- cuándo se reemplazó
  construccion_fecha timestamptz null,             -- cuándo se había generado
  construccion jsonb not null,
  constraint construcciones_historial_pkey primary key (id),
  constraint construcciones_historial_cliente_fkey foreign key (cliente_id) references public.clientes (id) on delete cascade
);
create index if not exists idx_construcciones_historial_cliente on public.construcciones_historial using btree (cliente_id, created_at desc);

create or replace function public.guardar_construccion_anterior() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.construccion is not null and old.construccion is distinct from new.construccion then
    insert into public.construcciones_historial (cliente_id, construccion_fecha, construccion)
    values (old.id, old.construccion_fecha, old.construccion);
    delete from public.construcciones_historial
    where cliente_id = old.id and id not in (
      select id from public.construcciones_historial where cliente_id = old.id order by created_at desc limit 10
    );
  end if;
  return new;
end;
$$;
revoke all on function public.guardar_construccion_anterior() from public, anon, authenticated;

drop trigger if exists trg_clientes_historial on public.clientes;
create trigger trg_clientes_historial
  before update on public.clientes
  for each row execute function public.guardar_construccion_anterior();

-- Solo el servidor del dashboard (service_role) lee las versiones; las escribe el trigger.
alter table public.construcciones_historial enable row level security;
grant select, delete on public.construcciones_historial to service_role;
