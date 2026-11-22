-- Datos y branding de la agencia (una sola fila, id = 1): membrete y firma de las propuestas.
-- Aplicar una vez en el SQL Editor de Supabase. Es seguro repetirlo.

create table if not exists public.agencia (
  id smallint not null default 1,
  updated_at timestamp with time zone not null default now(),
  nombre_comercial text null,
  lema text null,
  razon_social text null,
  identificador_fiscal text null,       -- RUT, RUC, NIT…
  email text null,
  telefonos text null,                  -- uno o varios, separados por comas
  web text null,
  direccion text null,
  -- Logo como data URL (PNG, JPG, WebP o SVG; máx. ~300 KB): evita configurar un bucket de Storage.
  logo text null,
  color_marca text null,                -- color de acento de los documentos, ej. #1d4ed8
  firmante_nombre text null,
  firmante_cargo text null,
  validez_dias integer not null default 30,
  nota_confidencialidad text null,
  constraint agencia_pkey primary key (id),
  constraint agencia_una_fila check (id = 1),
  constraint agencia_color_check check (color_marca is null or color_marca ~ '^#[0-9a-fA-F]{6}$'),
  constraint agencia_validez_check check (validez_dias between 1 and 365)
) tablespace pg_default;

insert into public.agencia (id) values (1) on conflict (id) do nothing;

drop trigger if exists trg_agencia_updated_at on public.agencia;
create trigger trg_agencia_updated_at
  before update on public.agencia
  for each row execute function public.set_updated_at();

grant select, insert, update on public.agencia to service_role;
