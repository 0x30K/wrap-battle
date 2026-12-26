-- ============================================================================
-- Wrap Battle — Migration 004: App Settings (Superuser SMS Login Toggle)
-- Run this in Supabase SQL Editor after 003_playlist_songs.sql.
-- ============================================================================

create table if not exists public.app_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.app_settings enable row level security;

drop policy if exists "Anyone can read app settings" on public.app_settings;
create policy "Anyone can read app settings"
  on public.app_settings for select
  to anon, authenticated
  using (true);

drop policy if exists "Superuser can manage app settings" on public.app_settings;
create policy "Superuser can manage app settings"
  on public.app_settings for all
  to authenticated
  using (private.get_my_app_role() = 'superuser')
  with check (private.get_my_app_role() = 'superuser');

grant select on public.app_settings to anon, authenticated;
grant insert, update, delete on public.app_settings to authenticated;

-- Seed SMS login as disabled by default
insert into public.app_settings (key, value)
values ('sms_login_enabled', 'false'::jsonb)
on conflict (key) do nothing;
