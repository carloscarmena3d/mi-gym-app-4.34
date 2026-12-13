-- Esquema aplicado en el proyecto Supabase "MiGymApp" (uzsqluwrysqtcebifodp). Migración: backups_table_and_rpc
create table public.backups (
  id bigint generated always as identity primary key,
  key_hash text not null,
  data jsonb not null,
  device text,
  size_bytes integer not null default 0,
  created_at timestamptz not null default now()
);
create index backups_key_created_idx on public.backups (key_hash, created_at desc);
alter table public.backups enable row level security;
-- Sin políticas: acceso solo por las funciones de abajo, que exigen la clave secreta.

create or replace function public._bk_hash(p_key text) returns text
language plpgsql immutable set search_path = public as $$
begin
  if p_key is null or length(p_key) < 32 then raise exception 'clave invalida'; end if;
  return encode(sha256(convert_to(p_key, 'utf8')), 'hex');
end $$;

create or replace function public.save_backup(p_key text, p_data jsonb, p_device text default null)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare h text := public._bk_hash(p_key); ts timestamptz;
begin
  if p_data is null or jsonb_typeof(p_data) <> 'object' then raise exception 'datos invalidos'; end if;
  insert into public.backups(key_hash, data, device, size_bytes)
    values (h, p_data, left(p_device, 200), length(p_data::text))
    returning created_at into ts;
  delete from public.backups where key_hash = h and id not in (
    select id from public.backups where key_hash = h order by created_at desc, id desc limit 40);
  return ts;
end $$;

create or replace function public.list_backups(p_key text)
returns table(id bigint, created_at timestamptz, size_bytes integer, device text)
language plpgsql security definer set search_path = public as $$
declare h text := public._bk_hash(p_key);
begin
  return query select b.id, b.created_at, b.size_bytes, b.device from public.backups b
    where b.key_hash = h order by b.created_at desc, b.id desc;
end $$;

create or replace function public.get_backup(p_key text, p_id bigint default null)
returns table(id bigint, created_at timestamptz, data jsonb)
language plpgsql security definer set search_path = public as $$
declare h text := public._bk_hash(p_key);
begin
  return query select b.id, b.created_at, b.data from public.backups b
    where b.key_hash = h and (p_id is null or b.id = p_id)
    order by b.created_at desc, b.id desc limit 1;
end $$;

revoke all on function public._bk_hash(text) from public, anon, authenticated;
revoke all on function public.save_backup(text, jsonb, text) from public;
revoke all on function public.list_backups(text) from public;
revoke all on function public.get_backup(text, bigint) from public;
grant execute on function public.save_backup(text, jsonb, text) to anon, authenticated;
grant execute on function public.list_backups(text) to anon, authenticated;
grant execute on function public.get_backup(text, bigint) to anon, authenticated;

-- Migración keepalive_function: lectura inocua para evitar la pausa por inactividad (la llama un workflow cada 2 días)
create or replace function public.keepalive()
returns timestamptz
language plpgsql security definer set search_path = public as $$
begin
  perform 1 from public.backups limit 1;
  return now();
end $$;
revoke all on function public.keepalive() from public;
grant execute on function public.keepalive() to anon, authenticated;

-- Migración progress_photos_bucket (V4.86): bucket privado para fotos de progreso. Sin políticas: solo la Edge Function "photos" (docs/edge/photos.ts) accede con la clave de servicio.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('progress-photos', 'progress-photos', false, 3000000, array['image/jpeg'])
on conflict (id) do nothing;

create or replace function public.photos_total_bytes(prefix text default null)
returns bigint language sql security definer set search_path = '' as $$
  select coalesce(sum((metadata->>'size')::bigint), 0) from storage.objects
  where bucket_id = 'progress-photos' and (prefix is null or name like prefix || '/%');
$$;
revoke all on function public.photos_total_bytes(text) from public, anon, authenticated;
grant execute on function public.photos_total_bytes(text) to service_role;

-- Migración steps_daily (V4.87): pasos diarios. Solo la Edge Function "steps" (docs/edge/steps.ts) accede, con la clave de servicio.
create table if not exists public.steps_daily (
  key_hash text not null,
  day date not null,
  steps integer not null check (steps >= 0 and steps <= 200000),
  updated_at timestamptz not null default now(),
  primary key (key_hash, day)
);
alter table public.steps_daily enable row level security;
revoke all on public.steps_daily from anon, authenticated;

create or replace function public.steps_upsert(p_key text, p_rows jsonb)
returns integer language plpgsql security definer set search_path = public as $$
declare n integer := 0; r jsonb;
begin
  if (select count(*) from public.steps_daily where key_hash = p_key) > 5000 then return -1; end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    insert into public.steps_daily (key_hash, day, steps)
    values (p_key, (r->>'date')::date, (r->>'steps')::integer)
    on conflict (key_hash, day) do update
      set steps = greatest(public.steps_daily.steps, excluded.steps), updated_at = now();
    n := n + 1;
  end loop;
  return n;
end $$;

create or replace function public.steps_list(p_key text, p_days integer default 365)
returns table (day date, steps integer, updated_at timestamptz)
language sql security definer set search_path = public as $$
  select day, steps, updated_at from public.steps_daily
  where key_hash = p_key and day >= current_date - least(greatest(p_days, 1), 1500)
  order by day;
$$;
revoke all on function public.steps_upsert(text, jsonb) from public, anon, authenticated;
revoke all on function public.steps_list(text, integer) from public, anon, authenticated;
grant execute on function public.steps_upsert(text, jsonb) to service_role;
grant execute on function public.steps_list(text, integer) to service_role;
