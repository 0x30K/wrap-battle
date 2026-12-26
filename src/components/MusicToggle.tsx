"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { Volume2, VolumeX } from "lucide-react";
import type { PlaylistSong } from "@/lib/types";

interface MusicToggleProps {
  /** Whether to try auto-playing on mount (true on splash screen, false on inner pages). */
  autoPlay?: boolean;
  /** Optional class override for positioning. Defaults to fixed upper-right corner. */
  className?: string;
}

const DEFAULT_SONGS: PlaylistSong[] = [
  {
    id: "default-christmas-trap",
    title: "Christmas Trap",
    file_url: "/audio/christmas-trap.mp3",
    storage_path: null,
    sort_order: 1,
  },
];

export function MusicToggle({
  autoPlay = false,
  className = "fixed top-5 right-5 z-30 flex items-center justify-center w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-slate-950/60 hover:bg-slate-950/80 border-2 border-white/40 text-white shadow-xl backdrop-blur-md transition cursor-pointer",
}: MusicToggleProps) {
  const [songs, setSongs] = useState<PlaylistSong[]>(DEFAULT_SONGS);
  const [trackIndex, setTrackIndex] = useState(0);
  const [musicOn, setMusicOn] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const userToggledRef = useRef(false);

  // Load ordered playlist from backend (falls back to bundled Christmas Trap)
  useEffect(() => {
    let active = true;
    fetch("/api/songs")
      .then((res) => res.json())
      .then((json: { songs?: PlaylistSong[] }) => {
        if (!active) return;
        if (Array.isArray(json.songs)) {
          setSongs(json.songs);
          setTrackIndex(0);
        }
      })
      .catch(() => {
        // Keep default track
      });
    return () => {
      active = false;
    };
  }, []);

  const currentSong = songs[trackIndex] ?? null;

  const tryPlay = useCallback(async () => {
    const el = audioRef.current;
    if (!el || !currentSong) return;
    try {
      el.volume = 0.55;
      await el.play();
      setMusicOn(true);
    } catch {
      setMusicOn(false);
    }
  }, [currentSong]);

  // Only attempt autoplay when autoPlay=true and user hasn't explicitly muted,
  // OR when advancing to the next song after user turned music ON.
  useEffect(() => {
    if (!currentSong) return;
    if ((autoPlay && !userToggledRef.current) || musicOn) {
      tryPlay();
    }
  }, [currentSong, autoPlay, musicOn, tryPlay]);

  function handleTrackEnded() {
    if (songs.length === 0) return;
    setTrackIndex((prev) => (prev + 1) % songs.length);
  }

  function toggleMusic() {
    const el = audioRef.current;
    if (!el || !currentSong) return;

    userToggledRef.current = true;
    if (musicOn) {
      el.pause();
      setMusicOn(false);
    } else {
      el.volume = 0.55;
      el.play()
        .then(() => setMusicOn(true))
        .catch(() => setMusicOn(false));
    }
  }

  if (!currentSong) return null;

  return (
    <>
      <audio
        ref={audioRef}
        src={currentSong.file_url}
        onEnded={handleTrackEnded}
        preload={autoPlay ? "auto" : "none"}
        className="hidden"
      />
      <button
        type="button"
        onClick={toggleMusic}
        aria-label={musicOn ? "Turn music off" : "Turn music on"}
        title={
          musicOn
            ? `Now playing: ${currentSong.title} (click to turn off)`
            : `Play: ${currentSong.title}`
        }
        className={className}
      >
        {musicOn ? (
          <Volume2 className="w-6 h-6 sm:w-7 sm:h-7 text-amber-300" />
        ) : (
          <VolumeX className="w-6 h-6 sm:w-7 sm:h-7 text-white/80" />
        )}
      </button>
    </>
  );
}
