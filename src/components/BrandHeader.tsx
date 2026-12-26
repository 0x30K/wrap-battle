"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { LogOut, ArrowLeft, Shield, Settings, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { type AppRole } from "@/lib/roles";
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
  const [settingsOpen, setSettingsOpen] = useState(false);

  const isSuper = appRole === "superuser";

  useEffect(() => {
    if (!settingsOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSettingsOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [settingsOpen]);

  async function handleSignOut() {
    setSettingsOpen(false);
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <>
      {/* Upper-right fixed controls: Settings Gear + Speaker Toggle (matching size & style) */}
      <div className="fixed top-5 right-5 z-30 flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          aria-label="Open settings"
          title="Settings"
          className="flex items-center justify-center w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-slate-950/60 hover:bg-slate-950/80 border-2 border-white/40 text-white shadow-xl backdrop-blur-md transition cursor-pointer"
        >
          <Settings className="w-6 h-6 sm:w-7 sm:h-7 text-white/90" />
        </button>

        <MusicToggle
          autoPlay={false}
          className="flex items-center justify-center w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-slate-950/60 hover:bg-slate-950/80 border-2 border-white/40 text-white shadow-xl backdrop-blur-md transition cursor-pointer"
        />
      </div>

      {/* Minimal Header: Optional Back button + Floating Horizontal Logo */}
      <header className="w-full max-w-5xl mx-auto px-4 pt-5 pb-3 pr-32 sm:pr-40">
        <div className="flex flex-wrap items-center gap-3">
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
      </header>

      {/* Settings Modal */}
      {settingsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="wb-settings-title"
          onClick={() => setSettingsOpen(false)}
        >
          <div
            className="wb-card animate-wb-pop relative w-full max-w-sm rounded-3xl p-6 space-y-5 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              aria-label="Close settings"
              className="absolute top-4 right-4 p-2 rounded-full text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="space-y-1">
              <h2
                id="wb-settings-title"
                className="text-2xl font-extrabold text-slate-900"
              >
                Settings
              </h2>
              {userName && (
                <p className="text-slate-600 font-bold text-base">
                  Signed in as {userName}
                </p>
              )}
            </div>

            <div className="space-y-3">
              {isSuper && (
                <Link
                  href="/admin"
                  onClick={() => setSettingsOpen(false)}
                  className="wb-btn-green w-full"
                >
                  <Shield className="w-5 h-5" />
                  <span>Admin Console</span>
                </Link>
              )}

              {showSignOut && (
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="wb-btn-primary w-full"
                >
                  <LogOut className="w-5 h-5" />
                  <span>Sign Out</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="wb-btn-secondary w-full"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
