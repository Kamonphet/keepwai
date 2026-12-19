-- Keepwai: boards, items and files for each signed-in user, and push subscriptions for reminders.
-- Run once in the Supabase SQL Editor (or with `supabase db push`).
--
-- Each row's `data` holds the app's Board or Item object as JSON, so new fields
-- need no migration. Ids come from the client and are unique per user only,
-- hence the (user_id, id) keys.

-- Boards ---------------------------------------------------------------------
create table if not exists public.boards (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null check (char_length(id) between 1 and 80),
  data jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 16384),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- Items ----------------------------------------------------------------------
create table if not exists public.items (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null check (char_length(id) between 1 and 80),
  board_id text not null check (char_length(board_id) between 1 and 80),
  -- Notes hold up to 100k characters and OCR text up to 8k.
  data jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 524288),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
create index if not exists items_user_board on public.items (user_id, board_id);

create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists boards_touch on public.boards;
create trigger boards_touch before update on public.boards for each row execute function public.touch_updated_at();
drop trigger if exists items_touch on public.items;
create trigger items_touch before update on public.items for each row execute function public.touch_updated_at();

-- Row Level Security: each user sees and changes only their own rows.
alter table public.boards enable row level security;
alter table public.items enable row level security;

drop policy if exists "own boards" on public.boards;
create policy "own boards" on public.boards for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "own items" on public.items;
create policy "own items" on public.items for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

revoke all on public.boards, public.items from anon;

-- Files ----------------------------------------------------------------------
-- Private bucket; every object lives under "<user id>/<blob id>".
insert into storage.buckets (id, name, public, file_size_limit)
values ('media', 'media', false, 52428800)
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit;

drop policy if exists "media read own" on storage.objects;
create policy "media read own" on storage.objects for select to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "media add own" on storage.objects;
create policy "media add own" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "media change own" on storage.objects;
create policy "media change own" on storage.objects for update to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "media delete own" on storage.objects;
create policy "media delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Push subscriptions ---------------------------------------------------------
create table if not exists public.push_subscriptions (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  endpoint text not null check (endpoint like 'https://%' and char_length(endpoint) < 1024),
  p256dh text not null check (char_length(p256dh) < 200),
  auth text not null check (char_length(auth) < 100),
  created_at timestamptz not null default now(),
  primary key (user_id, endpoint)
);
alter table public.push_subscriptions enable row level security;

drop policy if exists "own push subscriptions" on public.push_subscriptions;
create policy "own push subscriptions" on public.push_subscriptions for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

revoke all on public.push_subscriptions from anon;

-- Due tasks per user, for the morning reminder. Only the reminder function
-- (running with the service role) may call this.
create or replace function public.due_reminders(today date)
returns table (user_id uuid, total int, titles text[])
language sql stable security definer set search_path = '' as $$
  select i.user_id,
         count(*)::int,
         (array_agg(i.data->>'title' order by i.data->>'due'))[1:4]
  from public.items i
  join public.boards b on b.user_id = i.user_id and b.id = i.board_id
  where i.data->>'kind' = 'task'
    and coalesce((i.data->>'done')::boolean, false) = false
    and i.data->>'due' ~ '^\d{4}-\d{2}-\d{2}$'
    and (i.data->>'due')::date <= today
    and b.data->>'status' = 'active'
  group by i.user_id
$$;
revoke all on function public.due_reminders(date) from public, anon, authenticated;
grant execute on function public.due_reminders(date) to service_role;
