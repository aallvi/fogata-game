-- Pegar en el SQL Editor de Supabase. D1/D7 = volvió exactamente 1/7 días después de su primera visita.
with first as (
  select device_id, min(day) as day0, bool_or(tutorial_done) as tutorial, bool_or(installed) as installed, max(level) as level
  from public.daily_visits group by device_id
), origin as (
  select distinct on (device_id) device_id, source from public.daily_visits order by device_id, day
), t as (
  select f.*, o.source, (now() at time zone 'America/Santiago')::date as today,
    exists (select 1 from public.daily_visits v where v.device_id = f.device_id and v.day = f.day0 + 1) as d1,
    exists (select 1 from public.daily_visits v where v.device_id = f.device_id and v.day = f.day0 + 7) as d7
  from first f join origin o using (device_id)
)
select source as origen, count(*) as jugadores,
  round(100.0 * avg(tutorial::int), 1) as tutorial_pct,
  round(100.0 * avg(installed::int), 1) as instalada_pct,
  -- solo quienes ya tuvieron un día completo para volver
  round(100.0 * avg(d1::int) filter (where day0 + 1 < today), 1) as d1_pct,
  round(100.0 * avg(d7::int) filter (where day0 + 7 < today), 1) as d7_pct,
  round(avg(level), 1) as nivel_medio
from t group by source order by jugadores desc;
