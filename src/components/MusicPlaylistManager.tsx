"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import type { PlaylistSong } from "@/lib/types";
import { ConfirmModal } from "@/components/ConfirmModal";
import {
  Music,
  Upload,
  Trash2,
  ArrowUp,
  ArrowDown,
  Play,
  Square,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

interface MusicPlaylistManagerProps {
  adminKeyConfigured: boolean;
}

export function MusicPlaylistManager({
  adminKeyConfigured,
}: MusicPlaylistManagerProps) {
  const [songs, setSongs] = useState<PlaylistSong[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );
  const [pendingSong, setPendingSong] = useState<PlaylistSong | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const showMessage = (type: "ok" | "err", text: string) => {
    setNotice({ type, text });
    window.setTimeout(() => {
      setNotice((prev) => (prev?.text === text ? null : prev));
    }, 6000);
  };

  const loadSongs = useCallback(async () => {
    if (!adminKeyConfigured) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/admin/songs");
      const json = (await res.json()) as { songs?: PlaylistSong[]; error?: string };
      if (!res.ok) {
        showMessage("err", json.error || "Could not load playlist.");
      } else {
        setSongs(json.songs ?? []);
      }
    } catch {
      showMessage("err", "Network error loading playlist.");
    }
    setLoading(false);
  }, [adminKeyConfigured]);

  useEffect(() => {
    loadSongs();
  }, [loadSongs]);

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!file) {
      showMessage("err", "Please choose an audio file first.");
      return;
    }

    setBusy(true);
    const formData = new FormData();
    formData.append("file", file);
    if (title.trim()) {
      formData.append("title", title.trim());
    }

    const res = await fetch("/api/admin/songs", {
      method: "POST",
      body: formData,
    });
    const json = (await res.json()) as { error?: string };
    setBusy(false);

    if (!res.ok) {
      showMessage("err", json.error || "Could not upload song.");
      return;
    }

    setTitle("");
    setFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    showMessage("ok", "Song uploaded and added to the end of the playlist!");
    await loadSongs();
  }

  async function handleMove(id: string, direction: "up" | "down") {
    setBusy(true);
    const res = await fetch("/api/admin/songs", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, direction }),
    });
    const json = (await res.json()) as { error?: string };
    setBusy(false);
    if (!res.ok) {
      showMessage("err", json.error || "Could not reorder songs.");
      return;
    }
    await loadSongs();
  }

  function handleDelete(song: PlaylistSong) {
    setPendingSong(song);
  }

  async function confirmDeleteSong() {
    if (!pendingSong) return;
    const song = pendingSong;

    if (previewId === song.id) {
      audioRef.current?.pause();
      setPreviewId(null);
    }

    setBusy(true);
    const res = await fetch(`/api/admin/songs?id=${encodeURIComponent(song.id)}`, {
      method: "DELETE",
    });
    const json = (await res.json()) as { error?: string };
    setBusy(false);
    setPendingSong(null);
    if (!res.ok) {
      showMessage("err", json.error || "Could not remove song.");
      return;
    }
    showMessage("ok", `Removed "${song.title}".`);
    await loadSongs();
  }

  function handleTogglePreview(song: PlaylistSong) {
    if (!audioRef.current) return;
    if (previewId === song.id) {
      audioRef.current.pause();
      setPreviewId(null);
      return;
    }
    audioRef.current.src = song.file_url;
    audioRef.current
      .play()
      .then(() => setPreviewId(song.id))
      .catch(() => showMessage("err", "Could not play preview for this song."));
  }

  return (
    <section className="wb-card rounded-3xl p-6 sm:p-8 space-y-5">
      <audio
        ref={audioRef}
        onEnded={() => setPreviewId(null)}
        className="hidden"
      />

      <div>
        <div className="flex items-center gap-2.5">
          <Music className="w-6 h-6 text-red-700" />
          <h2 className="text-2xl font-extrabold text-slate-900">
            Background Music Playlist ({songs.length})
          </h2>
        </div>
        <p className="text-slate-600 text-base mt-1">
          Songs play on the login splash screen in the exact order listed below and
          loop automatically.
        </p>
      </div>

      {notice && (
        <div
          role="status"
          className={`flex items-center gap-3 p-4 rounded-2xl border-2 font-bold text-base ${
            notice.type === "ok"
              ? "bg-emerald-50 border-emerald-400 text-emerald-950"
              : "bg-red-50 border-red-400 text-red-950"
          }`}
        >
          {notice.type === "ok" ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {/* Upload Form */}
      <form
        onSubmit={handleUpload}
        className="bg-slate-50 border-2 border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4"
      >
        <h3 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
          <Upload className="w-5 h-5 text-emerald-700" />
          Upload a New Song
        </h3>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="song-title" className="wb-label">
              Song Title (optional)
            </label>
            <input
              id="song-title"
              type="text"
              className="wb-input"
              placeholder="Example: Jingle Bell Remix"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="song-file" className="wb-label">
              Audio File (.mp3, .wav, .m4a, .ogg) *
            </label>
            <input
              ref={fileInputRef}
              id="song-file"
              type="file"
              accept="audio/*,.mp3,.wav,.m4a,.ogg"
              className="wb-input py-2.5 text-sm file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-red-700 file:text-white file:font-bold file:cursor-pointer"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              required
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={busy || !adminKeyConfigured}
          className="wb-btn-green"
        >
          <Upload className="w-5 h-5" />
          {busy ? "Uploading..." : "Add Song to Playlist"}
        </button>
      </form>

      {/* Ordered Playlist */}
      {loading ? (
        <p className="text-slate-600 font-bold py-4 text-center">
          Loading playlist...
        </p>
      ) : songs.length === 0 ? (
        <div className="bg-slate-50 border-2 border-dashed border-slate-300 rounded-2xl p-6 text-center text-slate-600 font-bold">
          No songs in the playlist right now. Upload one above!
        </div>
      ) : (
        <ul className="divide-y divide-slate-200 border-2 border-slate-200 rounded-2xl bg-white overflow-hidden">
          {songs.map((song, idx) => (
            <li
              key={song.id}
              className="flex flex-wrap items-center justify-between gap-3 p-4"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-8 h-8 rounded-full bg-amber-100 text-amber-900 font-extrabold text-sm flex items-center justify-center shrink-0">
                  {idx + 1}
                </span>
                <div className="min-w-0">
                  <p className="font-extrabold text-slate-900 text-lg truncate">
                    {song.title}
                  </p>
                  <p className="text-xs text-slate-500 font-semibold">
                    {song.storage_path ? "Uploaded to Supabase Storage" : "Built-in starter track"}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleTogglePreview(song)}
                  className="wb-btn-secondary min-h-[40px] py-1.5 px-3 text-sm"
                  aria-label={previewId === song.id ? "Stop preview" : "Preview song"}
                >
                  {previewId === song.id ? (
                    <>
                      <Square className="w-4 h-4 text-red-700" />
                      Stop
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4 text-emerald-700" />
                      Play
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => handleMove(song.id, "up")}
                  disabled={busy || idx === 0}
                  className="wb-btn-secondary min-h-[40px] py-1.5 px-2.5 text-sm disabled:opacity-40"
                  aria-label="Move song up"
                  title="Move up"
                >
                  <ArrowUp className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleMove(song.id, "down")}
                  disabled={busy || idx === songs.length - 1}
                  className="wb-btn-secondary min-h-[40px] py-1.5 px-2.5 text-sm disabled:opacity-40"
                  aria-label="Move song down"
                  title="Move down"
                >
                  <ArrowDown className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(song)}
                  disabled={busy}
                  className="wb-btn-secondary min-h-[40px] py-1.5 px-3 text-sm text-red-700 border-red-200 hover:bg-red-50"
                >
                  <Trash2 className="w-4 h-4" />
                  Remove
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ConfirmModal
        open={Boolean(pendingSong)}
        title={`Remove "${pendingSong?.title ?? "Song"}"?`}
        message="This song will be removed from the splash screen playlist."
        confirmLabel="Yes, Remove"
        tone="danger"
        busy={busy}
        onCancel={() => setPendingSong(null)}
        onConfirm={confirmDeleteSong}
      />
    </section>
  );
}
