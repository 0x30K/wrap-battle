-- ============================================================================
-- Wrap Battle — Migration 006: Approval-Gated Sign-Up Requests
-- Run this in Supabase SQL Editor after 005_private_match_wishlists.sql.
-- ============================================================================

create table if not exists public.signup_requests (
  id uuid primary key default gen_random_uuid(),
  display_name text not null,
  email text not null,
  phone text,
  note text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create unique index if not exists idx_signup_requests_pending_email
  on public.signup_requests (lower(email))
  where status = 'pending';

create index if not exists idx_signup_requests_status_created
  on public.signup_requests (status, created_at desc);

alter table public.signup_requests enable row level security;

-- Anyone can submit a request (does NOT create an auth account)
drop policy if exists "Anyone can submit a signup request" on public.signup_requests;
create policy "Anyone can submit a signup request"
  on public.signup_requests for insert
  to anon, authenticated
  with check (status = 'pending');

-- Only the superuser can view, approve, or delete requests
drop policy if exists "Superuser can view signup requests" on public.signup_requests;
create policy "Superuser can view signup requests"
  on public.signup_requests for select
  to authenticated
  using (private.get_my_app_role() = 'superuser');

drop policy if exists "Superuser can update signup requests" on public.signup_requests;
create policy "Superuser can update signup requests"
  on public.signup_requests for update
  to authenticated
  using (private.get_my_app_role() = 'superuser')
  with check (private.get_my_app_role() = 'superuser');

drop policy if exists "Superuser can delete signup requests" on public.signup_requests;
create policy "Superuser can delete signup requests"
  on public.signup_requests for delete
  to authenticated
  using (private.get_my_app_role() = 'superuser');

grant insert on public.signup_requests to anon, authenticated;
grant select, update, delete on public.signup_requests to authenticated;
