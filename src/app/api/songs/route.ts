import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/format";
import type { PlaylistSong } from "@/lib/types";

const DEFAULT_FALLBACK_SONGS: PlaylistSong[] = [
  {
    id: "default-christmas-trap",
    title: "Christmas Trap",
    file_url: "/audio/christmas-trap.mp3",
    storage_path: null,
    sort_order: 1,
  },
];

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ songs: DEFAULT_FALLBACK_SONGS, migrated: false });
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("playlist_songs")
      .select("id, title, file_url, storage_path, sort_order, created_at")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });

    if (error) {
      // Table probably hasn't been created yet — serve the bundled default track
      return NextResponse.json({
        songs: DEFAULT_FALLBACK_SONGS,
        migrated: false,
      });
    }

    return NextResponse.json({
      songs: (data as PlaylistSong[]) ?? [],
      migrated: true,
    });
  } catch {
    return NextResponse.json({ songs: DEFAULT_FALLBACK_SONGS, migrated: false });
  }
}
