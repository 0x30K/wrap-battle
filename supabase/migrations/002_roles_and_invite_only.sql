-- ============================================================================
-- Wrap Battle — Migration 002: Roles (Superuser / Admin / Member)
-- Run this in Supabase SQL Editor after 001_wrap_battle_schema.sql.
-- ============================================================================

-- 1. Add app_role column to profiles
alter table public.profiles
  add column if not exists app_role text not null default 'member'
  check (app_role in ('superuser', 'admin', 'member'));

-- 2. Auto-assign superuser role to breshaun.black@gmail.com on signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text := 'member';
begin
  if lower(coalesce(new.email, '')) = 'breshaun.black@gmail.com' then
    v_role := 'superuser';
  end if;

  insert into public.profiles (id, email, phone, display_name, app_role)
  values (
    new.id,
    new.email,
    new.phone,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'display_name', ''),
      split_part(coalesce(new.email, ''), '@', 1),
      ''
    ),
    v_role
  )
  on conflict (id) do update
  set app_role = case
    when lower(coalesce(new.email, '')) = 'breshaun.black@gmail.com' then 'superuser'
    else public.profiles.app_role
  end;
  return new;
end;
$$;

-- Promote breshaun.black@gmail.com immediately if the account already exists
update public.profiles
set app_role = 'superuser'
where lower(coalesce(email, '')) = 'breshaun.black@gmail.com';

-- 3. Private helpers for role checks (safe, non-recursive)
create or replace function private.get_my_app_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.app_role
  from public.profiles p
  where p.id = (select auth.uid());
$$;

revoke all on function private.get_my_app_role() from public, anon;
grant execute on function private.get_my_app_role() to authenticated;

-- 4. Update profiles RLS: users can update their own display_name/avatar,
--    NOT their own app_role! Admins/superusers can view all profiles.
drop policy if exists "Users can view their own profile" on public.profiles;
create policy "Users view own profile or admins view all"
  on public.profiles for select to authenticated
  using (
    (select auth.uid()) = id
    or private.get_my_app_role() in ('admin', 'superuser')
  );

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update own profile without changing role"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id)
  with check (
    (select auth.uid()) = id
    and app_role = private.get_my_app_role()
  );

-- 5. Restrict creating new exchanges to admins & superusers
drop policy if exists "Authenticated users can create exchanges" on public.exchanges;
create policy "Admins and superusers can create exchanges"
  on public.exchanges for insert to authenticated
  with check (
    host_id = (select auth.uid())
    and private.get_my_app_role() in ('admin', 'superuser')
  );
