-- Logo para fondos oscuros (modo oscuro del survey público). Data URL como `logo`; null = se usa `logo`.
alter table public.agencia add column if not exists logo_oscuro text null;
