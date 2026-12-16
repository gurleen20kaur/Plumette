-- profiles: one row per user, created automatically at signup.
-- See ARCHITECTURE.md §3.

-- 1. Table ------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  timezone text,
  plan text not null default 'free' check (plan in ('free', 'pro')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Row Level Security: which ROWS a user can touch --------------------------

alter table public.profiles enable row level security;

create policy "Users can read their own profile"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

create policy "Users can update their own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- No insert or delete policies: the signup trigger inserts,
-- and deleting the auth user cascades.

-- 3. Column privileges: which COLUMNS a user can change -----------------------
-- Supabase grants everything to anon and authenticated by default.
-- RLS limits rows, not columns, so without this a user could set their own plan.

revoke all on public.profiles from anon;
revoke insert, update, delete, truncate on public.profiles from authenticated;
grant update (display_name, timezone) on public.profiles to authenticated;

-- 4. Keep updated_at current -------------------------------------------------

create extension if not exists moddatetime schema extensions;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute procedure extensions.moddatetime (updated_at);

-- 5. Create a profile when a user signs up -------------------------------------
-- security definer: runs as the function's owner, because the new user
-- has no insert rights on profiles.
-- search_path = '': nothing is looked up implicitly, so every name is
-- fully qualified (public.profiles) and can't be hijacked.

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, timezone)
  values (new.id, new.raw_user_meta_data ->> 'timezone');
  return new;
end;
$$;

-- Only the trigger should ever run this.
revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
