import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import { isAdminOrSuperuser, isSuperuser, type AppRole } from "@/lib/roles";
import type { PlaylistSong } from "@/lib/types";

async function requireAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("app_role")
    .eq("id", user.id)
    .maybeSingle();

  const role: AppRole = isSuperuser(profile?.app_role, user.email)
    ? "superuser"
    : (profile?.app_role as AppRole) || "member";

  if (!isAdminOrSuperuser(role)) return null;
  return { user, role };
}

function sanitizeFileName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export async function GET() {
  const caller = await requireAdmin();
  if (!caller) {
    return NextResponse.json({ error: "Not authorized." }, { status: 403 });
  }
  if (!isAdminConfigured()) {
    return NextResponse.json(
      { error: "SUPABASE_SERVICE_ROLE_KEY is not configured yet." },
      { status: 500 }
    );
  }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("playlist_songs")
    .select("id, title, file_url, storage_path, sort_order, created_at")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) {
    return NextResponse.json(
      { error: "Run 003_playlist_songs.sql in Supabase SQL Editor first." },
      { status: 500 }
    );
  }

  return NextResponse.json({ songs: (data as PlaylistSong[]) ?? [] });
}

export async function POST(request: Request) {
  const caller = await requireAdmin();
  if (!caller) {
    return NextResponse.json({ error: "Not authorized." }, { status: 403 });
  }
  if (!isAdminConfigured()) {
    return NextResponse.json(
      { error: "SUPABASE_SERVICE_ROLE_KEY is not configured yet." },
      { status: 500 }
    );
  }

  const formData = await request.formData();
  const file = formData.get("file");
  const rawTitle = String(formData.get("title") ?? "").trim();

  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json(
      { error: "Please pick an audio file (.mp3, .wav, .m4a, or .ogg)." },
      { status: 400 }
    );
  }

  if (file.size > 25 * 1024 * 1024) {
    return NextResponse.json(
      { error: "Please upload an audio file smaller than 25 MB." },
      { status: 400 }
    );
  }

  const title =
    rawTitle || file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim();
  const safeName = sanitizeFileName(file.name) || "track.mp3";
  const storagePath = `${Date.now()}-${safeName}`;

  const admin = createAdminClient();
  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  const { error: uploadError } = await admin.storage
    .from("music")
    .upload(storagePath, buffer, {
      contentType: file.type || "audio/mpeg",
      upsert: false,
    });

  if (uploadError) {
    return NextResponse.json({ error: uploadError.message }, { status: 500 });
  }

  const { data: urlData } = admin.storage.from("music").getPublicUrl(storagePath);

  const { data: existing } = await admin
    .from("playlist_songs")
    .select("sort_order")
    .order("sort_order", { ascending: false })
    .limit(1);

  const nextOrder =
    existing && existing.length > 0 ? Number(existing[0].sort_order) + 1 : 1;

  const { data: inserted, error: insertError } = await admin
    .from("playlist_songs")
    .insert({
      title,
      file_url: urlData.publicUrl,
      storage_path: storagePath,
      sort_order: nextOrder,
    })
    .select("*")
    .single();

  if (insertError) {
    await admin.storage.from("music").remove([storagePath]);
    return NextResponse.json({ error: insertError.message }, { status: 500 });
  }

  return NextResponse.json({ success: true, song: inserted });
}

export async function PATCH(request: Request) {
  const caller = await requireAdmin();
  if (!caller) {
    return NextResponse.json({ error: "Not authorized." }, { status: 403 });
  }
  if (!isAdminConfigured()) {
    return NextResponse.json(
      { error: "SUPABASE_SERVICE_ROLE_KEY is not configured yet." },
      { status: 500 }
    );
  }

  const body = (await request.json()) as {
    id?: string;
    direction?: "up" | "down";
  };

  if (!body.id || (body.direction !== "up" && body.direction !== "down")) {
    return NextResponse.json({ error: "Invalid reorder request." }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: songs, error } = await admin
    .from("playlist_songs")
    .select("id, sort_order")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (error || !songs) {
    return NextResponse.json(
      { error: error?.message || "Could not load playlist." },
      { status: 500 }
    );
  }

  const idx = songs.findIndex((s) => s.id === body.id);
  const swapIdx = body.direction === "up" ? idx - 1 : idx + 1;
  if (idx === -1 || swapIdx < 0 || swapIdx >= songs.length) {
    return NextResponse.json({ success: true });
  }

  const reordered = [...songs];
  [reordered[idx], reordered[swapIdx]] = [reordered[swapIdx], reordered[idx]];

  await Promise.all(
    reordered.map((song, i) =>
      admin
        .from("playlist_songs")
        .update({ sort_order: i + 1 })
        .eq("id", song.id)
    )
  );

  return NextResponse.json({ success: true });
}

export async function DELETE(request: Request) {
  const caller = await requireAdmin();
  if (!caller) {
    return NextResponse.json({ error: "Not authorized." }, { status: 403 });
  }
  if (!isAdminConfigured()) {
    return NextResponse.json(
      { error: "SUPABASE_SERVICE_ROLE_KEY is not configured yet." },
      { status: 500 }
    );
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing song id." }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: song } = await admin
    .from("playlist_songs")
    .select("id, storage_path")
    .eq("id", id)
    .maybeSingle();

  if (!song) {
    return NextResponse.json({ error: "Song not found." }, { status: 404 });
  }

  const { error: deleteError } = await admin
    .from("playlist_songs")
    .delete()
    .eq("id", id);

  if (deleteError) {
    return NextResponse.json({ error: deleteError.message }, { status: 500 });
  }

  if (song.storage_path) {
    await admin.storage.from("music").remove([song.storage_path]);
  }

  return NextResponse.json({ success: true });
}
