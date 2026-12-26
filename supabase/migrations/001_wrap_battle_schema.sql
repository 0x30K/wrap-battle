-- ============================================================================
-- Wrap Battle — Complete Supabase Schema, RLS Policies & Secret Draw RPCs
-- Target project: https://ofbaerbamxsozlxgnmsp.supabase.co
-- Run this entire file in the Supabase Dashboard -> SQL Editor.
-- ============================================================================

create extension if not exists pgcrypto with schema extensions;

-- Private schema for RLS helper functions (not exposed via the Data API)
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

-- 1. Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  email text,
  phone text,
  avatar_emoji text not null default '🎁',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- 2. Exchanges
create table if not exists public.exchanges (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  invite_code text not null unique default upper(substring(encode(extensions.gen_random_bytes(4), 'hex') from 1 for 6)),
  host_id uuid not null references auth.users (id) on delete cascade,
  event_date date,
  event_time text,
  location text,
  budget text,
  notes text,
  is_drawn boolean not null default false,
  drawn_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.exchanges enable row level security;

-- 3. Exchange Members
create table if not exists public.exchange_members (
  id uuid primary key default gen_random_uuid(),
  exchange_id uuid not null references public.exchanges (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  role text not null default 'member' check (role in ('host', 'member')),
  display_name text not null,
  invite_email text,
  invite_phone text,
  avatar_emoji text not null default '🎄',
  created_at timestamptz not null default now(),
  unique (exchange_id, user_id)
);

create index if not exists idx_exchange_members_exchange_id on public.exchange_members (exchange_id);
create index if not exists idx_exchange_members_user_id on public.exchange_members (user_id);

alter table public.exchange_members enable row level security;

-- 4. Exclusions (bidirectional: A cannot draw B, B cannot draw A)
create table if not exists public.exclusions (
  id uuid primary key default gen_random_uuid(),
  exchange_id uuid not null references public.exchanges (id) on delete cascade,
  member_a_id uuid not null references public.exchange_members (id) on delete cascade,
  member_b_id uuid not null references public.exchange_members (id) on delete cascade,
  created_at timestamptz not null default now(),
  check (member_a_id <> member_b_id)
);

create index if not exists idx_exclusions_exchange_id on public.exclusions (exchange_id);

alter table public.exclusions enable row level security;

-- 5. Assignments (STRICTLY SECRET: only the giver can read their own row)
create table if not exists public.assignments (
  id uuid primary key default gen_random_uuid(),
  exchange_id uuid not null references public.exchanges (id) on delete cascade,
  giver_member_id uuid not null references public.exchange_members (id) on delete cascade,
  giver_user_id uuid references auth.users (id) on delete set null,
  receiver_member_id uuid not null references public.exchange_members (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (exchange_id, giver_member_id),
  unique (exchange_id, receiver_member_id)
);

create index if not exists idx_assignments_exchange_id on public.assignments (exchange_id);
create index if not exists idx_assignments_giver_user_id on public.assignments (giver_user_id);

alter table public.assignments enable row level security;

-- 6. Wishlist Items
create table if not exists public.wishlist_items (
  id uuid primary key default gen_random_uuid(),
  exchange_id uuid not null references public.exchanges (id) on delete cascade,
  member_id uuid not null references public.exchange_members (id) on delete cascade,
  owner_user_id uuid references auth.users (id) on delete set null,
  title text not null,
  url text,
  price_note text,
  notes text,
  priority text not null default 'like' check (priority in ('love', 'like', 'any')),
  created_at timestamptz not null default now()
);

create index if not exists idx_wishlist_items_exchange_id on public.wishlist_items (exchange_id);
create index if not exists idx_wishlist_items_member_id on public.wishlist_items (member_id);

alter table public.wishlist_items enable row level security;

-- 7. Gift Claims (separate table so the gift owner can NEVER see who claimed their gifts)
create table if not exists public.gift_claims (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null unique references public.wishlist_items (id) on delete cascade,
  exchange_id uuid not null references public.exchanges (id) on delete cascade,
  owner_user_id uuid references auth.users (id) on delete set null,
  owner_member_id uuid not null references public.exchange_members (id) on delete cascade,
  claimed_by_user_id uuid not null references auth.users (id) on delete cascade,
  claimed_at timestamptz not null default now()
);

create index if not exists idx_gift_claims_exchange_id on public.gift_claims (exchange_id);
create index if not exists idx_gift_claims_item_id on public.gift_claims (item_id);

alter table public.gift_claims enable row level security;

-- ============================================================================
-- Helper functions in private schema (prevents RLS recursion)
-- ============================================================================
create or replace function private.is_exchange_member(p_exchange_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.exchange_members em
    where em.exchange_id = p_exchange_id
      and em.user_id = (select auth.uid())
  );
$$;

create or replace function private.is_exchange_host(p_exchange_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.exchanges e
    where e.id = p_exchange_id
      and e.host_id = (select auth.uid())
  );
$$;

revoke all on function private.is_exchange_member(uuid) from public, anon;
revoke all on function private.is_exchange_host(uuid) from public, anon;
grant execute on function private.is_exchange_member(uuid) to authenticated;
grant execute on function private.is_exchange_host(uuid) to authenticated;

-- ============================================================================
-- RLS Policies
-- ============================================================================

-- profiles
drop policy if exists "Users can view their own profile" on public.profiles;
create policy "Users can view their own profile"
  on public.profiles for select to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "Users can insert their own profile" on public.profiles;
create policy "Users can insert their own profile"
  on public.profiles for insert to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- exchanges
drop policy if exists "Members can view their exchanges" on public.exchanges;
create policy "Members can view their exchanges"
  on public.exchanges for select to authenticated
  using (private.is_exchange_member(id) or host_id = (select auth.uid()));

drop policy if exists "Authenticated users can create exchanges" on public.exchanges;
create policy "Authenticated users can create exchanges"
  on public.exchanges for insert to authenticated
  with check (host_id = (select auth.uid()));

drop policy if exists "Hosts can update their exchanges" on public.exchanges;
create policy "Hosts can update their exchanges"
  on public.exchanges for update to authenticated
  using (host_id = (select auth.uid()))
  with check (host_id = (select auth.uid()));

drop policy if exists "Hosts can delete their exchanges" on public.exchanges;
create policy "Hosts can delete their exchanges"
  on public.exchanges for delete to authenticated
  using (host_id = (select auth.uid()));

-- exchange_members
drop policy if exists "Members can view members in their exchange" on public.exchange_members;
create policy "Members can view members in their exchange"
  on public.exchange_members for select to authenticated
  using (private.is_exchange_member(exchange_id) or private.is_exchange_host(exchange_id));

drop policy if exists "Hosts can add members or users can add themselves as host" on public.exchange_members;
create policy "Hosts can add members or users can add themselves as host"
  on public.exchange_members for insert to authenticated
  with check (
    private.is_exchange_host(exchange_id)
    or (user_id = (select auth.uid()) and role = 'host')
  );

drop policy if exists "Hosts can update members or users can update own row" on public.exchange_members;
create policy "Hosts can update members or users can update own row"
  on public.exchange_members for update to authenticated
  using (private.is_exchange_host(exchange_id) or user_id = (select auth.uid()))
  with check (private.is_exchange_host(exchange_id) or user_id = (select auth.uid()));

drop policy if exists "Hosts can remove members" on public.exchange_members;
create policy "Hosts can remove members"
  on public.exchange_members for delete to authenticated
  using (private.is_exchange_host(exchange_id));

-- exclusions
drop policy if exists "Members can view exclusions" on public.exclusions;
create policy "Members can view exclusions"
  on public.exclusions for select to authenticated
  using (private.is_exchange_member(exchange_id) or private.is_exchange_host(exchange_id));

drop policy if exists "Hosts can add exclusions" on public.exclusions;
create policy "Hosts can add exclusions"
  on public.exclusions for insert to authenticated
  with check (private.is_exchange_host(exchange_id));

drop policy if exists "Hosts can remove exclusions" on public.exclusions;
create policy "Hosts can remove exclusions"
  on public.exclusions for delete to authenticated
  using (private.is_exchange_host(exchange_id));

-- assignments (STRICTLY only the giver can see their own assignment!)
drop policy if exists "Givers can view only their own assignment" on public.assignments;
create policy "Givers can view only their own assignment"
  on public.assignments for select to authenticated
  using (giver_user_id = (select auth.uid()));

-- wishlist_items
drop policy if exists "Exchange members can view wishlist items" on public.wishlist_items;
create policy "Exchange members can view wishlist items"
  on public.wishlist_items for select to authenticated
  using (private.is_exchange_member(exchange_id) or private.is_exchange_host(exchange_id));

drop policy if exists "Members can add their own wishlist items" on public.wishlist_items;
create policy "Members can add their own wishlist items"
  on public.wishlist_items for insert to authenticated
  with check (
    private.is_exchange_member(exchange_id)
    and owner_user_id = (select auth.uid())
  );

drop policy if exists "Owners can update their own wishlist items" on public.wishlist_items;
create policy "Owners can update their own wishlist items"
  on public.wishlist_items for update to authenticated
  using (owner_user_id = (select auth.uid()))
  with check (owner_user_id = (select auth.uid()));

drop policy if exists "Owners or hosts can delete wishlist items" on public.wishlist_items;
create policy "Owners or hosts can delete wishlist items"
  on public.wishlist_items for delete to authenticated
  using (owner_user_id = (select auth.uid()) or private.is_exchange_host(exchange_id));

-- gift_claims (owner is strictly blocked from reading/claiming their own gifts!)
drop policy if exists "Members can view claims on other peoples gifts" on public.gift_claims;
create policy "Members can view claims on other peoples gifts"
  on public.gift_claims for select to authenticated
  using (
    private.is_exchange_member(exchange_id)
    and (owner_user_id is null or owner_user_id <> (select auth.uid()))
    and not exists (
      select 1 from public.exchange_members em
      where em.id = owner_member_id and em.user_id = (select auth.uid())
    )
  );

drop policy if exists "Members can claim other peoples gifts" on public.gift_claims;
create policy "Members can claim other peoples gifts"
  on public.gift_claims for insert to authenticated
  with check (
    private.is_exchange_member(exchange_id)
    and claimed_by_user_id = (select auth.uid())
    and (owner_user_id is null or owner_user_id <> (select auth.uid()))
    and not exists (
      select 1 from public.exchange_members em
      where em.id = owner_member_id and em.user_id = (select auth.uid())
    )
  );

drop policy if exists "Claimers can unclaim gifts they claimed" on public.gift_claims;
create policy "Claimers can unclaim gifts they claimed"
  on public.gift_claims for delete to authenticated
  using (claimed_by_user_id = (select auth.uid()));

-- ============================================================================
-- Auth trigger: automatically create profile on first Magic Link sign-in
-- ============================================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, phone, display_name)
  values (
    new.id,
    new.email,
    new.phone,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'display_name', ''),
      split_part(coalesce(new.email, ''), '@', 1),
      ''
    )
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================================
-- RPCs: Invite preview, Join by code, and Secret Santa Draw
-- ============================================================================

-- Safe public preview for /join/[code] before signing in
create or replace function public.get_exchange_preview(p_invite_code text)
returns table (
  id uuid,
  name text,
  event_date date,
  event_time text,
  location text,
  budget text,
  is_drawn boolean,
  member_count bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    e.id,
    e.name,
    e.event_date,
    e.event_time,
    e.location,
    e.budget,
    e.is_drawn,
    (select count(*) from public.exchange_members em where em.exchange_id = e.id) as member_count
  from public.exchanges e
  where upper(e.invite_code) = upper(trim(p_invite_code))
  limit 1;
$$;

revoke all on function public.get_exchange_preview(text) from public;
grant execute on function public.get_exchange_preview(text) to anon, authenticated;

-- Join an exchange by invite code (claims a pre-added member slot by email/phone if one exists)
create or replace function public.join_exchange_by_code(
  p_invite_code text,
  p_display_name text,
  p_avatar_emoji text default '🎄'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_exchange_id uuid;
  v_existing_member_id uuid;
  v_user_email text;
  v_user_phone text;
  v_slot_id uuid;
begin
  if v_uid is null then
    raise exception 'Please sign in first.';
  end if;

  select id into v_exchange_id
  from public.exchanges
  where upper(invite_code) = upper(trim(p_invite_code))
  limit 1;

  if v_exchange_id is null then
    raise exception 'We could not find a gift exchange with that invite code.';
  end if;

  -- Already a member?
  select id into v_existing_member_id
  from public.exchange_members
  where exchange_id = v_exchange_id and user_id = v_uid
  limit 1;

  if v_existing_member_id is not null then
    return v_exchange_id;
  end if;

  select email, phone into v_user_email, v_user_phone
  from auth.users
  where id = v_uid;

  -- Try to attach to a pre-added member slot matching email or phone
  select id into v_slot_id
  from public.exchange_members
  where exchange_id = v_exchange_id
    and user_id is null
    and (
      (v_user_email is not null and lower(invite_email) = lower(v_user_email))
      or (v_user_phone is not null and invite_phone = v_user_phone)
    )
  limit 1;

  if v_slot_id is not null then
    update public.exchange_members
    set user_id = v_uid,
        display_name = coalesce(nullif(trim(p_display_name), ''), display_name),
        avatar_emoji = coalesce(nullif(p_avatar_emoji, ''), avatar_emoji)
    where id = v_slot_id;

    -- Also link any assignments already created for this slot
    update public.assignments
    set giver_user_id = v_uid
    where exchange_id = v_exchange_id and giver_member_id = v_slot_id;
  else
    insert into public.exchange_members (exchange_id, user_id, role, display_name, invite_email, invite_phone, avatar_emoji)
    values (
      v_exchange_id,
      v_uid,
      'member',
      coalesce(nullif(trim(p_display_name), ''), split_part(coalesce(v_user_email, 'Family Member'), '@', 1)),
      v_user_email,
      v_user_phone,
      coalesce(nullif(p_avatar_emoji, ''), '🎄')
    );
  end if;

  -- Keep profile display name updated
  update public.profiles
  set display_name = coalesce(nullif(trim(p_display_name), ''), display_name),
      avatar_emoji = coalesce(nullif(p_avatar_emoji, ''), avatar_emoji),
      updated_at = now()
  where id = v_uid;

  return v_exchange_id;
end;
$$;

revoke all on function public.join_exchange_by_code(text, text, text) from public, anon;
grant execute on function public.join_exchange_by_code(text, text, text) to authenticated;

-- Host-only secret draw (never returns the pairings to anyone!)
create or replace function public.run_exchange_draw(p_exchange_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_member_ids uuid[];
  v_user_ids uuid[];
  v_receivers uuid[];
  v_n int;
  v_attempt int := 0;
  v_valid boolean;
  v_i int;
begin
  if v_uid is null or not private.is_exchange_host(p_exchange_id) then
    raise exception 'Only the host can draw names.';
  end if;

  select array_agg(id order by created_at), array_agg(user_id order by created_at)
  into v_member_ids, v_user_ids
  from public.exchange_members
  where exchange_id = p_exchange_id;

  v_n := coalesce(array_length(v_member_ids, 1), 0);
  if v_n < 2 then
    raise exception 'Add at least 2 people before drawing names.';
  end if;

  -- Random rejection sampling (fast & exact for family exchanges)
  while v_attempt < 2000 loop
    v_attempt := v_attempt + 1;

    select array_agg(x order by random())
    into v_receivers
    from unnest(v_member_ids) as x;

    v_valid := true;
    for v_i in 1..v_n loop
      -- Cannot draw yourself
      if v_member_ids[v_i] = v_receivers[v_i] then
        v_valid := false;
        exit;
      end if;

      -- Check bidirectional exclusions
      if exists (
        select 1 from public.exclusions ex
        where ex.exchange_id = p_exchange_id
          and (
            (ex.member_a_id = v_member_ids[v_i] and ex.member_b_id = v_receivers[v_i])
            or (ex.member_b_id = v_member_ids[v_i] and ex.member_a_id = v_receivers[v_i])
          )
      ) then
        v_valid := false;
        exit;
      end if;
    end loop;

    exit when v_valid;
  end loop;

  if not v_valid then
    raise exception 'Could not find a valid draw with the current exclusions. Try removing one exclusion rule.';
  end if;

  delete from public.assignments where exchange_id = p_exchange_id;

  for v_i in 1..v_n loop
    insert into public.assignments (exchange_id, giver_member_id, giver_user_id, receiver_member_id)
    values (p_exchange_id, v_member_ids[v_i], v_user_ids[v_i], v_receivers[v_i]);
  end loop;

  update public.exchanges
  set is_drawn = true, drawn_at = now()
  where id = p_exchange_id;

  return jsonb_build_object('success', true, 'count', v_n);
end;
$$;

revoke all on function public.run_exchange_draw(uuid) from public, anon;
grant execute on function public.run_exchange_draw(uuid) to authenticated;

-- Host-only reset draw
create or replace function public.reset_exchange_draw(p_exchange_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or not private.is_exchange_host(p_exchange_id) then
    raise exception 'Only the host can reset the draw.';
  end if;

  delete from public.assignments where exchange_id = p_exchange_id;
  update public.exchanges set is_drawn = false, drawn_at = null where id = p_exchange_id;

  return jsonb_build_object('success', true);
end;
$$;

revoke all on function public.reset_exchange_draw(uuid) from public, anon;
grant execute on function public.reset_exchange_draw(uuid) to authenticated;

-- Explicit grants for Data API
grant select, insert, update, delete on
  public.profiles,
  public.exchanges,
  public.exchange_members,
  public.exclusions,
  public.wishlist_items,
  public.gift_claims
to authenticated;
grant select on public.assignments to authenticated;
