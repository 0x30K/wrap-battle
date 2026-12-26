"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import Image from "next/image";
import { Volume2, VolumeX, X } from "lucide-react";
import { LoginForm } from "@/components/LoginForm";
import type { PlaylistSong } from "@/lib/types";

interface SplashLoginProps {
  nextPath?: string;
  initialError?: string;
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

export function SplashLogin({ nextPath = "/", initialError }: SplashLoginProps) {
  const [showLogin, setShowLogin] = useState(Boolean(initialError));
  const [songs, setSongs] = useState<PlaylistSong[]>(DEFAULT_SONGS);
  const [trackIndex, setTrackIndex] = useState(0);
  const [musicOn, setMusicOn] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const userMutedRef = useRef(false);

  // Load ordered playlist from backend (falls back to Christmas Trap)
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
        // Keep bundled Christmas Trap track
      });
    return () => {
      active = false;
    };
  }, []);

  const currentSong = songs[trackIndex] ?? null;

  const tryPlay = useCallback(async () => {
    const el = audioRef.current;
    if (!el || !currentSong || userMutedRef.current) return;
    try {
      el.volume = 0.55;
      await el.play();
      setMusicOn(true);
    } catch {
      // Browser blocked autoplay until first user gesture
      setMusicOn(false);
    }
  }, [currentSong]);

  // Attempt autoplay whenever track changes and user hasn't muted
  useEffect(() => {
    if (!currentSong) return;
    tryPlay();
  }, [currentSong, tryPlay]);

  function handleTrackEnded() {
    if (songs.length === 0) return;
    setTrackIndex((prev) => (prev + 1) % songs.length);
  }

  function toggleMusic() {
    const el = audioRef.current;
    if (!el || !currentSong) return;

    if (musicOn) {
      userMutedRef.current = true;
      el.pause();
      setMusicOn(false);
    } else {
      userMutedRef.current = false;
      el.volume = 0.55;
      el.play()
        .then(() => setMusicOn(true))
        .catch(() => setMusicOn(false));
    }
  }

  function handleOpenLogin() {
    if (!musicOn && !userMutedRef.current) {
      tryPlay();
    }
    setShowLogin(true);
  }

  return (
    <main className="relative min-h-screen w-full flex flex-col items-center justify-center p-4 overflow-hidden">
      {/* Real Audio Playlist Player (loops in order) */}
      {currentSong && (
        <audio
          ref={audioRef}
          src={currentSong.file_url}
          onEnded={handleTrackEnded}
          preload="auto"
          className="hidden"
        />
      )}

      {/* Speaker Toggle — Upper Right */}
      {currentSong && (
        <button
          type="button"
          onClick={toggleMusic}
          aria-label={musicOn ? "Turn music off" : "Turn music on"}
          title={
            musicOn
              ? `Now playing: ${currentSong.title} (click to mute)`
              : `Play: ${currentSong.title}`
          }
          className="fixed top-5 right-5 z-30 flex items-center justify-center w-14 h-14 rounded-full bg-slate-950/60 hover:bg-slate-950/80 border-2 border-white/40 text-white shadow-xl backdrop-blur-md transition cursor-pointer"
        >
          {musicOn ? (
            <Volume2 className="w-7 h-7 text-amber-300" />
          ) : (
            <VolumeX className="w-7 h-7 text-white/80" />
          )}
        </button>
      )}

      {!showLogin ? (
        <button
          type="button"
          onClick={handleOpenLogin}
          className="flex flex-col items-center justify-center gap-6 cursor-pointer focus:outline-none group"
        >
          <Image
            src="/images/wrap-battle-logo.png"
            alt="Wrap Battle logo — click to login"
            width={420}
            height={340}
            className="w-72 sm:w-96 md:w-[420px] h-auto object-contain animate-wb-pulse select-none"
            priority
          />
          <span className="animate-wb-fade text-white font-extrabold text-2xl sm:text-3xl tracking-wide drop-shadow-[0_4px_12px_rgba(0,0,0,0.85)] bg-slate-950/45 border border-white/30 px-8 py-3 rounded-full backdrop-blur-sm">
            Click to Login
          </span>
        </button>
      ) : (
        <div className="wb-card animate-wb-pop relative w-full max-w-lg rounded-3xl p-6 sm:p-8 space-y-5">
          <button
            type="button"
            onClick={() => setShowLogin(false)}
            aria-label="Back to logo screen"
            className="absolute top-4 right-4 p-2 rounded-full text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>

          <div className="flex flex-col items-center text-center space-y-2">
            <Image
              src="/images/wrap-battle-logo.png"
              alt="Wrap Battle logo"
              width={180}
              height={140}
              className="h-28 sm:h-32 w-auto object-contain drop-shadow"
              priority
            />
            <h1 className="text-3xl font-extrabold text-slate-900">
              Welcome to Wrap Battle
            </h1>
            <p className="text-slate-700 text-lg">
              Enter your email or phone number for a one-tap sign-in link.
            </p>
          </div>

          <LoginForm nextPath={nextPath} initialError={initialError} />
        </div>
      )}
    </main>
  );
}
