import type { AppRole } from "@/lib/roles";

export interface Profile {
  id: string;
  display_name: string;
  email: string | null;
  phone: string | null;
  avatar_emoji: string;
  app_role?: AppRole;
  created_at: string;
}

export interface Exchange {
  id: string;
  name: string;
  invite_code: string;
  host_id: string;
  event_date: string | null;
  event_time: string | null;
  location: string | null;
  budget: string | null;
  notes: string | null;
  is_drawn: boolean;
  drawn_at: string | null;
  created_at: string;
}

export interface ExchangeMember {
  id: string;
  exchange_id: string;
  user_id: string | null;
  role: "host" | "member";
  display_name: string;
  invite_email: string | null;
  invite_phone: string | null;
  avatar_emoji: string;
  created_at: string;
}

export interface Exclusion {
  id: string;
  exchange_id: string;
  member_a_id: string;
  member_b_id: string;
  created_at: string;
}

export interface WishlistItem {
  id: string;
  exchange_id: string;
  member_id: string;
  owner_user_id: string | null;
  title: string;
  url: string | null;
  price_note: string | null;
  notes: string | null;
  priority: "love" | "like" | "any";
  created_at: string;
}

export interface GiftClaim {
  id: string;
  item_id: string;
  exchange_id: string;
  owner_user_id: string | null;
  owner_member_id: string;
  claimed_by_user_id: string;
  claimed_at: string;
}

export interface Assignment {
  id: string;
  exchange_id: string;
  giver_member_id: string;
  giver_user_id: string | null;
  receiver_member_id: string;
  created_at: string;
}

export interface ExchangePreview {
  id: string;
  name: string;
  event_date: string | null;
  event_time: string | null;
  location: string | null;
  budget: string | null;
  is_drawn: boolean;
  member_count: number;
}

export interface PlaylistSong {
  id: string;
  title: string;
  file_url: string;
  storage_path: string | null;
  sort_order: number;
  created_at?: string;
}
