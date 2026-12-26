"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import Image from "next/image";
import { Volume2, VolumeX, X } from "lucide-react";
import { LoginForm } from "@/components/LoginForm";

interface SplashLoginProps {
  nextPath?: string;
  initialError?: string;
}

// Gentle holiday music-box melody ("We Wish You a Merry Christmas" motif)
const MELODY: Array<{ freq: number; dur: number }> = [
  { freq: 392.0, dur: 0.42 }, // G4
  { freq: 523.25, dur: 0.42 }, // C5
  { freq: 523.25, dur: 0.21 }, // C5
  { freq: 587.33, dur: 0.21 }, // D5
  { freq: 523.25, dur: 0.21 }, // C5
  { freq: 493.88, dur: 0.21 }, // B4
  { freq: 440.0, dur: 0.42 }, // A4
  { freq: 440.0, dur: 0.42 }, // A4
  { freq: 440.0, dur: 0.42 }, // A4
  { freq: 587.33, dur: 0.42 }, // D5
  { freq: 587.33, dur: 0.21 }, // D5
  { freq: 659.25, dur: 0.21 }, // E5
  { freq: 587.33, dur: 0.21 }, // D5
  { freq: 523.25, dur: 0.21 }, // C5
  { freq: 493.88, dur: 0.42 }, // B4
  { freq: 392.0, dur: 0.42 }, // G4
  { freq: 392.0, dur: 0.42 }, // G4
  { freq: 659.25, dur: 0.42 }, // E5
  { freq: 659.25, dur: 0.21 }, // E5
  { freq: 698.46, dur: 0.21 }, // F5
  { freq: 659.25, dur: 0.21 }, // E5
  { freq: 587.33, dur: 0.21 }, // D5
  { freq: 523.25, dur: 0.42 }, // C5
  { freq: 440.0, dur: 0.42 }, // A4
  { freq: 392.0, dur: 0.21 }, // G4
  { freq: 392.0, dur: 0.21 }, // G4
  { freq: 440.0, dur: 0.42 }, // A4
  { freq: 587.33, dur: 0.42 }, // D5
  { freq: 493.88, dur: 0.42 }, // B4
  { freq: 523.25, dur: 0.84 }, // C5
  { freq: 0, dur: 0.6 }, // rest
];

export function SplashLogin({ nextPath = "/", initialError }: SplashLoginProps) {
  const [showLogin, setShowLogin] = useState(Boolean(initialError));
  const [musicOn, setMusicOn] = useState(false);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const timerRef = useRef<number | null>(null);
  const stepRef = useRef(0);
  const playingRef = useRef(false);

  const stopMusic = useCallback(() => {
    playingRef.current = false;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setMusicOn(false);
  }, []);

  const scheduleNextNote = useCallback(() => {
    if (!playingRef.current || !audioCtxRef.current) return;
    const ctx = audioCtxRef.current;
    const note = MELODY[stepRef.current % MELODY.length];
    stepRef.current += 1;

    if (note.freq > 0) {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(note.freq, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.075, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + note.dur * 0.95);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + note.dur);
    }

    timerRef.current = window.setTimeout(() => {
      scheduleNextNote();
    }, note.dur * 1000);
  }, []);

  const startMusic = useCallback(async () => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;

      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      if (audioCtxRef.current.state === "suspended") {
        await audioCtxRef.current.resume();
      }
      if (playingRef.current) return;

      playingRef.current = true;
      setMusicOn(true);
      scheduleNextNote();
    } catch {
      // Browser blocked autoplay; user can tap the speaker icon manually
    }
  }, [scheduleNextNote]);

  function toggleMusic() {
    if (playingRef.current) {
      stopMusic();
    } else {
      startMusic();
    }
  }

  // Try starting music gently on first visit; clean up on unmount
  useEffect(() => {
    const attempt = window.setTimeout(() => {
      startMusic();
    }, 150);

    return () => {
      window.clearTimeout(attempt);
      playingRef.current = false;
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, [startMusic]);

  function handleOpenLogin() {
    if (!playingRef.current) {
      startMusic();
    }
    setShowLogin(true);
  }

  return (
    <main className="relative min-h-screen w-full flex flex-col items-center justify-center p-4 overflow-hidden">
      {/* Speaker Toggle — Upper Right */}
      <button
        type="button"
        onClick={toggleMusic}
        aria-label={musicOn ? "Turn music off" : "Turn music on"}
        title={musicOn ? "Turn music off" : "Turn music on"}
        className="fixed top-5 right-5 z-30 flex items-center justify-center w-14 h-14 rounded-full bg-slate-950/60 hover:bg-slate-950/80 border-2 border-white/40 text-white shadow-xl backdrop-blur-md transition cursor-pointer"
      >
        {musicOn ? (
          <Volume2 className="w-7 h-7 text-amber-300" />
        ) : (
          <VolumeX className="w-7 h-7 text-white/80" />
        )}
      </button>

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
