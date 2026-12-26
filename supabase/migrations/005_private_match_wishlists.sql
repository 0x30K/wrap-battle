-- ============================================================================
-- Wrap Battle — Migration 005: Private Match Wishlists
-- Only let users read their OWN wishlist items OR the person they drew!
-- Run this in Supabase SQL Editor after 004_app_settings.sql.
-- ============================================================================

drop policy if exists "Exchange members can view wishlist items" on public.wishlist_items;

create policy "Users can view only their own list or their Secret Santa match"
  on public.wishlist_items for select to authenticated
  using (
    owner_user_id = (select auth.uid())
    or exists (
      select 1
      from public.assignments a
      where a.exchange_id = public.wishlist_items.exchange_id
        and a.giver_user_id = (select auth.uid())
        and a.receiver_member_id = public.wishlist_items.member_id
    )
  );
