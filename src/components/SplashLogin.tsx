"use client";

import { useState } from "react";
import Image from "next/image";
import { X } from "lucide-react";
import { LoginForm } from "@/components/LoginForm";
import { MusicToggle } from "@/components/MusicToggle";

interface SplashLoginProps {
  nextPath?: string;
  initialError?: string;
}

export function SplashLogin({ nextPath = "/", initialError }: SplashLoginProps) {
  const [showLogin, setShowLogin] = useState(Boolean(initialError));

  return (
    <main className="relative h-dvh w-full flex flex-col items-center justify-center p-4 overflow-hidden overscroll-none">
      {/* Speaker Toggle — Upper Right (auto-plays playlist on splash screen) */}
      <MusicToggle autoPlay={true} />

      {!showLogin ? (
        <button
          type="button"
          onClick={() => setShowLogin(true)}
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
          <span className="animate-wb-fade text-white font-extrabold text-2xl sm:text-3xl tracking-wide drop-shadow-[0_4px_14px_rgba(0,0,0,0.9)]">
            Click to Login
          </span>
        </button>
      ) : (
        <div className="wb-card animate-wb-pop relative w-full max-w-lg max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-3xl p-6 sm:p-8 space-y-5">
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
