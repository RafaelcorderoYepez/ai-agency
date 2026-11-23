-- Segundo color de marca de los documentos: el primario (color_marca) va en títulos, barra del membrete
-- y total; el acento en barras de sección, destacados y etiquetas. Sin acento se usa el primario.
alter table public.agencia add column if not exists color_acento text null;
alter table public.agencia drop constraint if exists agencia_color_acento_check;
alter table public.agencia add constraint agencia_color_acento_check
  check (color_acento is null or color_acento ~ '^#[0-9a-fA-F]{6}$');
