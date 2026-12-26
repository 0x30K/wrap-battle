"use client";

import Image from "next/image";
import Link from "next/link";
import { LogOut, ArrowLeft, Shield } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { isAdminOrSuperuser, type AppRole } from "@/lib/roles";
import { MusicToggle } from "@/components/MusicToggle";

interface BrandHeaderProps {
  userName?: string | null;
  backHref?: string;
  backLabel?: string;
  showSignOut?: boolean;
  appRole?: AppRole | null;
}

export function BrandHeader({
  userName,
  backHref,
  backLabel = "All Exchanges",
  showSignOut = true,
  appRole,
}: BrandHeaderProps) {
  const router = useRouter();

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <>
      {/* Speaker toggle in upper-right corner (defaults OFF on inner pages) */}
      <MusicToggle autoPlay={false} />
      <header className="w-full max-w-5xl mx-auto px-4 pt-5 pb-3 pr-20 sm:pr-24">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Horizontal logo floating cleanly without a box */}
          <div className="flex items-center gap-3">
            {backHref && (
              <Link
                href={backHref}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-950/55 hover:bg-slate-950/75 border border-white/20 text-white font-bold text-sm transition backdrop-blur-md shadow"
                aria-label={backLabel}
              >
                <ArrowLeft className="w-4 h-4" />
                <span className="hidden sm:inline">{backLabel}</span>
              </Link>
            )}
            <Link href="/" className="flex items-center shrink-0">
              <Image
                src="/images/wrap-battle-logo-horizontal.png"
                alt="Wrap Battle"
                width={330}
                height={78}
                className="h-[60px] sm:h-[72px] w-auto object-contain drop-shadow-[0_6px_14px_rgba(0,0,0,0.65)]"
                priority
              />
            </Link>
          </div>

          {/* Action buttons stay neatly grouped in a crisp frosted pill */}
          <div className="flex items-center gap-2 sm:gap-2.5 bg-slate-950/55 backdrop-blur-md border border-white/20 rounded-2xl px-3 py-2 shadow-lg">
            {isAdminOrSuperuser(appRole) && (
              <Link
                href="/admin"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-400/25 hover:bg-amber-400/35 border border-amber-300/40 text-amber-100 font-bold text-sm transition"
              >
                <Shield className="w-4 h-4" />
                <span>Admin</span>
              </Link>
            )}
            {userName && (
              <span className="text-white/95 font-bold text-sm sm:text-base bg-white/10 px-3.5 py-1.5 rounded-full hidden sm:inline">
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
    </>
  );
}
