-- One cloud save per player. `revision` gives optimistic concurrency between devices.
create table public.game_saves (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null,
  revision bigint not null default 1,
  updated_at timestamptz not null default now(),
  constraint game_saves_data_object check (jsonb_typeof(data) = 'object'),
  constraint game_saves_data_size check (octet_length(data::text) < 65536)
);

alter table public.game_saves enable row level security;

revoke all on public.game_saves from anon, authenticated;
grant select, insert, update on public.game_saves to authenticated;

create policy "read own save" on public.game_saves
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "create own save" on public.game_saves
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "update own save" on public.game_saves
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create function public.touch_updated_at() returns trigger
  language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
revoke execute on function public.touch_updated_at() from public, anon, authenticated;

create trigger game_saves_touch before update on public.game_saves
  for each row execute function public.touch_updated_at();
