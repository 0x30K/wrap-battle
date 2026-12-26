-- ============================================================================
-- Wrap Battle — Migration 003: Background Music Playlist & Storage Bucket
-- Run this in Supabase SQL Editor after 002_roles_and_invite_only.sql.
-- ============================================================================

-- 1. Playlist songs table (publicly readable so the login splash can play music)
create table if not exists public.playlist_songs (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  file_url text not null,
  storage_path text,
  sort_order int not null default 1,
  created_at timestamptz not null default now()
);

create index if not exists idx_playlist_songs_sort_order
  on public.playlist_songs (sort_order asc, created_at asc);

alter table public.playlist_songs enable row level security;

drop policy if exists "Anyone can read playlist songs" on public.playlist_songs;
create policy "Anyone can read playlist songs"
  on public.playlist_songs for select
  to anon, authenticated
  using (true);

drop policy if exists "Admins can manage playlist songs" on public.playlist_songs;
create policy "Admins can manage playlist songs"
  on public.playlist_songs for all
  to authenticated
  using (private.get_my_app_role() in ('admin', 'superuser'))
  with check (private.get_my_app_role() in ('admin', 'superuser'));

grant select on public.playlist_songs to anon, authenticated;
grant insert, update, delete on public.playlist_songs to authenticated;

-- Seed the default Christmas Trap track if the table is empty
insert into public.playlist_songs (title, file_url, storage_path, sort_order)
select 'Christmas Trap', '/audio/christmas-trap.mp3', null, 1
where not exists (select 1 from public.playlist_songs);

-- 2. Public storage bucket for uploaded songs
insert into storage.buckets (id, name, public)
values ('music', 'music', true)
on conflict (id) do update set public = true;

drop policy if exists "Public can read music files" on storage.objects;
create policy "Public can read music files"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'music');

drop policy if exists "Admins can upload music files" on storage.objects;
create policy "Admins can upload music files"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'music'
    and private.get_my_app_role() in ('admin', 'superuser')
  );

drop policy if exists "Admins can update music files" on storage.objects;
create policy "Admins can update music files"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'music'
    and private.get_my_app_role() in ('admin', 'superuser')
  )
  with check (
    bucket_id = 'music'
    and private.get_my_app_role() in ('admin', 'superuser')
  );

drop policy if exists "Admins can delete music files" on storage.objects;
create policy "Admins can delete music files"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'music'
    and private.get_my_app_role() in ('admin', 'superuser')
  );
