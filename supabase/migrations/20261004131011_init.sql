-- Phase 0: foundations. Profiles (one per auth user) and categories.
-- Every table has RLS enabled with explicit policies.

-- Popote lives in its own schema: the Supabase instance on the VPS (api.kristof.works)
-- is shared with other apps, whose tables occupy `public`. Exposed through the API
-- (PGRST_DB_SCHEMAS); clients pass db: { schema: "popote" } (src/lib/supabase/schema.ts).
create schema if not exists popote;
grant usage on schema popote to anon, authenticated, service_role;
-- Same defaults as Supabase gives `public`: access is decided by RLS and explicit revokes.
alter default privileges in schema popote grant all on tables to anon, authenticated, service_role;
alter default privileges in schema popote grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema popote grant all on routines to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Shared helpers
-- ---------------------------------------------------------------------------

-- Colour tokens a user can pick (notebook cover, categories). Mirrors src/styles/tokens.css.
create domain popote.color_token as text
  check (value in ('encre', 'tomate', 'sauge', 'prune', 'laiton', 'abricot', 'bleu-nuit'));

create function popote.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------

create table popote.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  first_name text not null default '' check (char_length(first_name) <= 50),
  avatar_url text,
  notebook_name text check (char_length(notebook_name) <= 60),
  notebook_color popote.color_token not null default 'tomate',
  -- Set when the user finishes onboarding (name, cover, avatar).
  onboarded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table popote.profiles is 'Public profile and notebook settings, one row per auth user.';

create trigger profiles_set_updated_at
  before update on popote.profiles
  for each row execute function popote.set_updated_at();

alter table popote.profiles enable row level security;

-- Phase 0: a user only sees their own profile. Friends' profiles open up in phase 2.
create policy "profiles: read own"
  on popote.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

create policy "profiles: update own"
  on popote.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Rows are created by popote.ensure_profile(), never directly by clients.
revoke insert, delete on popote.profiles from anon, authenticated;
revoke all on popote.profiles from anon;

-- Auth is shared with other apps on the same Supabase instance, so no trigger on
-- auth.users: the profile is created on the first visit to Popote (getProfile) or the
-- first MCP call. first_name comes from the magic-link sign-up form, or from Google.
create function popote.create_profile_for(p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into popote.profiles (id, first_name, avatar_url)
  select
    u.id,
    left(coalesce(
      nullif(u.raw_user_meta_data ->> 'first_name', ''),
      nullif(u.raw_user_meta_data ->> 'given_name', ''),
      split_part(coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name', ''), ' ', 1)
    ), 50),
    u.raw_user_meta_data ->> 'avatar_url'
  from auth.users u
  where u.id = p_user
  on conflict (id) do nothing;
end;
$$;

revoke execute on function popote.create_profile_for(uuid) from public, anon, authenticated;

-- The signed-in user's profile, created if missing. Idempotent.
create function popote.ensure_profile()
returns void
language sql
security definer
set search_path = ''
as $$
  select popote.create_profile_for((select auth.uid()));
$$;

revoke execute on function popote.ensure_profile() from public, anon;
grant execute on function popote.ensure_profile() to authenticated;

-- ---------------------------------------------------------------------------
-- categories
-- ---------------------------------------------------------------------------

create table popote.categories (
  id uuid primary key default gen_random_uuid(),
  -- null = default category, shared by everyone.
  user_id uuid references popote.profiles (id) on delete cascade,
  -- Default categories carry a key translated by the UI (src/messages); custom ones a name.
  default_key text unique,
  name text check (char_length(name) between 1 and 40),
  color_token popote.color_token not null,
  icon_key text not null,
  position smallint not null default 0,
  created_at timestamptz not null default now(),
  constraint categories_default_or_custom check (
    (user_id is null and default_key is not null and name is null)
    or (user_id is not null and default_key is null and name is not null)
  )
);

create unique index categories_user_name_key on popote.categories (user_id, lower(name)) where user_id is not null;
create index categories_user_id_idx on popote.categories (user_id);

alter table popote.categories enable row level security;

create policy "categories: read defaults and own"
  on popote.categories for select
  to authenticated
  using (user_id is null or (select auth.uid()) = user_id);

create policy "categories: insert own"
  on popote.categories for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "categories: update own"
  on popote.categories for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "categories: delete own"
  on popote.categories for delete
  to authenticated
  using ((select auth.uid()) = user_id);

revoke all on popote.categories from anon;

-- Default categories (production data, not seed).
insert into popote.categories (default_key, color_token, icon_key, position) values
  ('mains', 'tomate', 'c-plat', 1),
  ('starters', 'sauge', 'c-entree', 2),
  ('desserts', 'prune', 'c-dessert', 3),
  ('apero', 'laiton', 'c-apero', 4),
  ('brunch', 'abricot', 'c-brunch', 5);
