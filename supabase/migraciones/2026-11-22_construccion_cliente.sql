-- Fase 3.3: entregables por cliente (Agente 5.3 · constructor por cliente). La landing y el flujo de n8n
-- generados para un cliente concreto se guardan en su fila. Aplicar una vez en el SQL Editor de Supabase.
-- Es seguro repetirlo.
--
-- construccion = { resumen_construccion, landing_html | null, n8n_workflow_json, control_calidad, meta }
-- (mismo formato que "Proyectos".output_construccion, más meta: partes generadas, idioma, fuentes usadas).
alter table public.clientes add column if not exists construccion jsonb null;
alter table public.clientes add column if not exists construccion_fecha timestamp with time zone null;
