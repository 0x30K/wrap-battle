"use client";

import Image from "next/image";
import Link from "next/link";
import { LogOut, ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

interface BrandHeaderProps {
  userName?: string | null;
  backHref?: string;
  backLabel?: string;
  showSignOut?: boolean;
}

export function BrandHeader({
  userName,
  backHref,
  backLabel = "All Exchanges",
  showSignOut = true,
}: BrandHeaderProps) {
  const router = useRouter();

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <header className="w-full max-w-5xl mx-auto px-4 pt-5 pb-3">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-950/55 backdrop-blur-md border border-white/20 rounded-2xl px-4 py-3 shadow-lg">
        <div className="flex items-center gap-3">
          {backHref && (
            <Link
              href={backHref}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-sm transition"
              aria-label={backLabel}
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">{backLabel}</span>
            </Link>
          )}
          <Link href="/" className="flex items-center gap-2.5">
            <Image
              src="/images/wrap-battle-logo.png"
              alt="Wrap Battle logo"
              width={56}
              height={44}
              className="h-11 w-auto object-contain drop-shadow"
              priority
            />
            <span className="text-white font-extrabold text-xl tracking-tight hidden sm:inline">
              Wrap Battle
            </span>
          </Link>
        </div>

        <div className="flex items-center gap-3">
          {userName && (
            <span className="text-white/95 font-bold text-sm sm:text-base bg-white/10 px-3.5 py-1.5 rounded-full">
              Hi, {userName}
            </span>
          )}
          {showSignOut && (
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-sm transition cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
