-- ============================================================================
-- Hearth Household & Family Manager — Supabase PostgreSQL Schema
-- ============================================================================
-- Safe to run in a dedicated Supabase project OR a shared project (all tables
-- and functions are cleanly namespaced with the `hearth_` prefix).
--
-- How to apply:
--   1. Open your Supabase Dashboard -> SQL Editor -> New Query
--   2. Paste this entire file and click "Run"
--   3. In Authentication -> Providers -> Email, ensure Email/Password is enabled
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Core Tables
-- ----------------------------------------------------------------------------

create table if not exists public.hearth_households (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'My Household',
  invite_code text not null unique,
  auto_reset_recurring boolean not null default true,
  last_recurring_reset_at text,
  google_calendar jsonb not null default '{"connected":false,"syncedCalendarIds":[],"autoSync":false}'::jsonb,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.hearth_household_users (
  household_id uuid not null references public.hearth_households(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (household_id, user_id)
);

create index if not exists idx_hearth_household_users_user_id
  on public.hearth_household_users(user_id);

create table if not exists public.hearth_family_members (
  id text primary key,
  household_id uuid not null references public.hearth_households(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  name text not null,
  role text not null default 'parent' check (role in ('parent', 'child', 'other')),
  initials text not null,
  color text not null default '#C65D3B',
  soft_color text not null default '#FCEEE8',
  email text,
  google_calendar_id text,
  points integer not null default 0,
  current_streak integer not null default 0,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_hearth_family_members_household
  on public.hearth_family_members(household_id);

create table if not exists public.hearth_calendar_events (
  id text primary key,
  household_id uuid not null references public.hearth_households(id) on delete cascade,
  title text not null,
  date text not null,
  start_time text,
  end_time text,
  all_day boolean not null default false,
  location text,
  description text,
  member_ids text[] not null default '{}',
  is_shared boolean not null default false,
  category text not null default 'family'
    check (category in ('family', 'school', 'health', 'sports', 'work', 'home', 'social')),
  source text not null default 'hearth' check (source in ('hearth', 'google')),
  google_event_id text,
  google_calendar_id text,
  created_at timestamptz not null default now()
);

create index if not exists idx_hearth_calendar_events_household_date
  on public.hearth_calendar_events(household_id, date);

create table if not exists public.hearth_chores (
  id text primary key,
  household_id uuid not null references public.hearth_households(id) on delete cascade,
  title text not null,
  description text,
  assignee_id text not null default 'unassigned',
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  due_date text not null,
  recurrence jsonb not null default '{"frequency":"none"}'::jsonb,
  completed boolean not null default false,
  completed_at text,
  streak integer not null default 0,
  points integer not null default 15,
  room text,
  created_at timestamptz not null default now()
);

create index if not exists idx_hearth_chores_household_due
  on public.hearth_chores(household_id, due_date);

create table if not exists public.hearth_shopping_lists (
  id text primary key,
  household_id uuid not null references public.hearth_households(id) on delete cascade,
  name text not null,
  type text not null default 'custom' check (type in ('grocery', 'shopping', 'custom')),
  description text,
  icon text not null default 'list-todo',
  color text not null default '#3E7A56',
  created_at text not null
);

create index if not exists idx_hearth_shopping_lists_household
  on public.hearth_shopping_lists(household_id);

create table if not exists public.hearth_list_items (
  id text primary key,
  household_id uuid not null references public.hearth_households(id) on delete cascade,
  list_id text not null references public.hearth_shopping_lists(id) on delete cascade,
  name text not null,
  checked boolean not null default false,
  quantity text,
  aisle text,
  store_tag text,
  estimated_cost numeric,
  url text,
  notes text,
  added_by text,
  created_at text not null
);

create index if not exists idx_hearth_list_items_list
  on public.hearth_list_items(list_id);

create index if not exists idx_hearth_list_items_household
  on public.hearth_list_items(household_id);

create table if not exists public.hearth_notes (
  id text primary key,
  household_id uuid not null references public.hearth_households(id) on delete cascade,
  section text not null default 'general'
    check (section in ('wifi_guest', 'emergency', 'meal_plan', 'maintenance', 'general')),
  title text not null,
  content text not null default '',
  pinned boolean not null default false,
  tags text[],
  wifi_details jsonb,
  contact_details jsonb,
  meal_details jsonb,
  maintenance_details jsonb,
  updated_at text not null
);

create index if not exists idx_hearth_notes_household_section
  on public.hearth_notes(household_id, section);

-- ----------------------------------------------------------------------------
-- 2. Security Helper & Invite Code Functions
-- ----------------------------------------------------------------------------

create or replace function public.generate_hearth_invite_code()
returns text
language plpgsql
as $$
declare
  chars constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  code text := 'HRTH-';
  i int;
begin
  for i in 1..4 loop
    code := code || substr(chars, 1 + floor(random() * length(chars))::int, 1);
  end loop;
  return code;
end;
$$;

create or replace function public.is_hearth_member(p_household_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.hearth_household_users
    where household_id = p_household_id
      and user_id = auth.uid()
  );
$$;

-- Atomically creates a household and adds the authenticated user as owner.
create or replace function public.create_hearth_household(p_name text)
returns table (id uuid, name text, invite_code text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_code text;
  v_id uuid;
  v_clean_name text := coalesce(nullif(trim(p_name), ''), 'My Household');
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  loop
    v_code := public.generate_hearth_invite_code();
    exit when not exists (
      select 1 from public.hearth_households where hearth_households.invite_code = v_code
    );
  end loop;

  insert into public.hearth_households (name, invite_code, created_by)
  values (v_clean_name, v_code, v_user_id)
  returning hearth_households.id into v_id;

  insert into public.hearth_household_users (household_id, user_id, role)
  values (v_id, v_user_id, 'owner');

  return query
    select h.id, h.name, h.invite_code
    from public.hearth_households h
    where h.id = v_id;
end;
$$;

-- Joins an existing household by its invite code (case-insensitive).
create or replace function public.join_hearth_household_by_code(p_invite_code text)
returns table (id uuid, name text, invite_code text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_clean_code text := upper(trim(p_invite_code));
  v_household record;
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  select h.id, h.name, h.invite_code
  into v_household
  from public.hearth_households h
  where upper(h.invite_code) = v_clean_code
  limit 1;

  if v_household.id is null then
    raise exception 'No household found for invite code "%"', v_clean_code;
  end if;

  insert into public.hearth_household_users (household_id, user_id, role)
  values (v_household.id, v_user_id, 'member')
  on conflict (household_id, user_id) do nothing;

  return query
    select v_household.id, v_household.name, v_household.invite_code;
end;
$$;

-- Regenerates a household's invite code for an authenticated member.
create or replace function public.regenerate_hearth_invite_code(p_household_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text;
begin
  if not public.is_hearth_member(p_household_id) then
    raise exception 'Not authorized for this household';
  end if;

  loop
    v_code := public.generate_hearth_invite_code();
    exit when not exists (
      select 1 from public.hearth_households where invite_code = v_code
    );
  end loop;

  update public.hearth_households
  set invite_code = v_code, updated_at = now()
  where id = p_household_id;

  return v_code;
end;
$$;

grant execute on function public.create_hearth_household(text) to authenticated;
grant execute on function public.join_hearth_household_by_code(text) to authenticated;
grant execute on function public.regenerate_hearth_invite_code(uuid) to authenticated;

-- ----------------------------------------------------------------------------
-- 3. Row-Level Security (RLS) Policies
-- ----------------------------------------------------------------------------

alter table public.hearth_households enable row level security;
alter table public.hearth_household_users enable row level security;
alter table public.hearth_family_members enable row level security;
alter table public.hearth_calendar_events enable row level security;
alter table public.hearth_chores enable row level security;
alter table public.hearth_shopping_lists enable row level security;
alter table public.hearth_list_items enable row level security;
alter table public.hearth_notes enable row level security;

-- hearth_households
drop policy if exists "Members can view their household" on public.hearth_households;
create policy "Members can view their household"
  on public.hearth_households for select
  using (public.is_hearth_member(id));

drop policy if exists "Members can update their household" on public.hearth_households;
create policy "Members can update their household"
  on public.hearth_households for update
  using (public.is_hearth_member(id))
  with check (public.is_hearth_member(id));

-- hearth_household_users
drop policy if exists "Members can view household user links" on public.hearth_household_users;
create policy "Members can view household user links"
  on public.hearth_household_users for select
  using (user_id = auth.uid() or public.is_hearth_member(household_id));

drop policy if exists "Users can leave a household" on public.hearth_household_users;
create policy "Users can leave a household"
  on public.hearth_household_users for delete
  using (user_id = auth.uid());

-- hearth_family_members
drop policy if exists "Members manage family profiles" on public.hearth_family_members;
create policy "Members manage family profiles"
  on public.hearth_family_members for all
  using (public.is_hearth_member(household_id))
  with check (public.is_hearth_member(household_id));

-- hearth_calendar_events
drop policy if exists "Members manage calendar events" on public.hearth_calendar_events;
create policy "Members manage calendar events"
  on public.hearth_calendar_events for all
  using (public.is_hearth_member(household_id))
  with check (public.is_hearth_member(household_id));

-- hearth_chores
drop policy if exists "Members manage chores" on public.hearth_chores;
create policy "Members manage chores"
  on public.hearth_chores for all
  using (public.is_hearth_member(household_id))
  with check (public.is_hearth_member(household_id));

-- hearth_shopping_lists
drop policy if exists "Members manage shopping lists" on public.hearth_shopping_lists;
create policy "Members manage shopping lists"
  on public.hearth_shopping_lists for all
  using (public.is_hearth_member(household_id))
  with check (public.is_hearth_member(household_id));

-- hearth_list_items
drop policy if exists "Members manage list items" on public.hearth_list_items;
create policy "Members manage list items"
  on public.hearth_list_items for all
  using (public.is_hearth_member(household_id))
  with check (public.is_hearth_member(household_id));

-- hearth_notes
drop policy if exists "Members manage household notes" on public.hearth_notes;
create policy "Members manage household notes"
  on public.hearth_notes for all
  using (public.is_hearth_member(household_id))
  with check (public.is_hearth_member(household_id));

-- ----------------------------------------------------------------------------
-- 4. Enable Supabase Realtime for Cross-Device Sync
-- ----------------------------------------------------------------------------

do $$
declare
  tbl text;
  tables text[] := array[
    'hearth_households',
    'hearth_family_members',
    'hearth_calendar_events',
    'hearth_chores',
    'hearth_shopping_lists',
    'hearth_list_items',
    'hearth_notes'
  ];
begin
  foreach tbl in array tables loop
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = tbl
    ) then
      execute format('alter publication supabase_realtime add table public.%I', tbl);
    end if;
  end loop;
end;
$$;
