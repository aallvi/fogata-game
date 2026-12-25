-- Anonymous usage stats: one row per device (random id, never linked to an account) and day.
create table public.daily_visits (
  device_id uuid not null,
  day date not null,
  source text not null default 'directo' check (length(source) between 1 and 64),
  installed boolean not null default false,
  tutorial_done boolean not null default false,
  level smallint not null default 1 check (level between 1 and 999),
  primary key (device_id, day)
);
create index daily_visits_day on public.daily_visits (day);

-- No policies and no grants: the game can only write, through track_visit.
alter table public.daily_visits enable row level security;
revoke all on public.daily_visits from anon, authenticated;

create function public.track_visit(p_device uuid, p_source text, p_installed boolean, p_tutorial_done boolean, p_level int)
  returns void language plpgsql security definer set search_path = '' as $$
declare
  today date := (now() at time zone 'America/Santiago')::date;
begin
  insert into public.daily_visits as v (device_id, day, source, installed, tutorial_done, level)
  values (p_device, today, coalesce(nullif(left(p_source, 64), ''), 'directo'), coalesce(p_installed, false),
          coalesce(p_tutorial_done, false), least(greatest(coalesce(p_level, 1), 1), 999))
  on conflict (device_id, day) do update set
    installed = v.installed or excluded.installed,
    tutorial_done = v.tutorial_done or excluded.tutorial_done,
    level = greatest(v.level, excluded.level);
  -- kept for 12 months (see privacidad.html)
  delete from public.daily_visits where day < today - 365;
end;
$$;
revoke execute on function public.track_visit(uuid, text, boolean, boolean, int) from public, authenticated;
grant execute on function public.track_visit(uuid, text, boolean, boolean, int) to anon;

-- Lets signed-in players erase their own account; game_saves goes with it (on delete cascade).
create function public.delete_account()
  returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;
revoke execute on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;
