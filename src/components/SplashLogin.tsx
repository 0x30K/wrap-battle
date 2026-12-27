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
            width={630}
            height={510}
            className="w-72 sm:w-96 md:w-[630px] max-w-[90vw] max-h-[68dvh] h-auto object-contain animate-wb-pulse select-none"
            priority
          />
          <span className="animate-wb-fade text-white font-extrabold text-2xl sm:text-3xl tracking-wide drop-shadow-[0_4px_14px_rgba(0,0,0,0.9)]">
            Click to Login
          </span>
        </button>
      ) : (
        <div className="wb-card animate-wb-pop relative w-full max-w-md max-h-[calc(100dvh-1.5rem)] overflow-y-auto rounded-3xl p-4 sm:p-6 space-y-2.5 sm:space-y-3">
          <button
            type="button"
            onClick={() => setShowLogin(false)}
            aria-label="Back to logo screen"
            className="absolute top-3 right-3 p-1.5 rounded-full text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex flex-col items-center text-center space-y-0.5 sm:space-y-1">
            <Image
              src="/images/wrap-battle-logo.png"
              alt="Wrap Battle logo"
              width={160}
              height={120}
              className="h-16 sm:h-20 w-auto object-contain drop-shadow"
              priority
            />
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 leading-tight">
              Welcome to Wrap Battle
            </h1>
            <p className="text-slate-600 text-xs sm:text-sm font-semibold">
              Sign in with an email link or password.
            </p>
          </div>

          <LoginForm nextPath={nextPath} initialError={initialError} />
        </div>
      )}
    </main>
  );
}
